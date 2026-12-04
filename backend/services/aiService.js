// --- BLOCK 1: Import Gemini SDK and Type helpers ---
import { GoogleGenAI, Type } from "@google/genai";

const MODEL_NAME = "gemini-3.5-flash-lite";

function getAIClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing in backend/.env");
  }
  return new GoogleGenAI();
}


// --- BLOCK 2: Structured JSON schemas for workflow generation & AI suggestions ---
const workflowGenerationSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    summary: { type: Type.STRING },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          type: { type: Type.STRING, enum: ["trigger", "action", "condition"] },
          app: { type: Type.STRING },
          description: { type: Type.STRING },
          parentId: { type: Type.STRING },
          branch: { type: Type.STRING, enum: ["next", "true", "false"] },
          conditionRule: { type: Type.STRING },
          target: { type: Type.STRING }
        },
        required: ["id", "type", "app", "description"]
      }
    }
  },
  required: ["title", "summary", "steps"]
};

const improvementSchema = {
  type: Type.OBJECT,
  properties: {
    suggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          reason: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["high", "medium", "low"] },
          app: { type: Type.STRING },
          type: { type: Type.STRING, enum: ["action", "condition"] },
          description: { type: Type.STRING }
        },
        required: ["title", "reason", "priority", "app", "type", "description"]
      }
    }
  },
  required: ["suggestions"]
};


// --- BLOCK 3: Convert AI step list into clean positioned React Flow nodes & edges ---
export function stepsToGraph(steps = []) {
  const stepMap = new Map(steps.map((s) => [String(s.id), s]));
  const depthMap = new Map();
  const branchOffsetMap = new Map();

  function getDepth(stepId, visited = new Set()) {
    if (depthMap.has(stepId)) return depthMap.get(stepId);
    if (visited.has(stepId)) return 0;
    visited.add(stepId);

    const step = stepMap.get(stepId);
    if (!step || !step.parentId || !stepMap.has(String(step.parentId))) {
      depthMap.set(stepId, 0);
      return 0;
    }

    const parentDepth = getDepth(String(step.parentId), visited);
    const depth = parentDepth + 1;
    depthMap.set(stepId, depth);
    return depth;
  }

  // Fallback sequential parentId if AI omitted parentId on linear steps
  const normalizedSteps = steps.map((step, index) => {
    const id = String(step.id || index + 1);
    let parentId = step.parentId ? String(step.parentId) : "";
    if (!parentId && index > 0) {
      parentId = String(steps[index - 1].id || index);
    }
    return { ...step, id, parentId };
  });

  // Refresh map with normalized IDs
  stepMap.clear();
  normalizedSteps.forEach((s) => stepMap.set(s.id, s));

  const depthBuckets = new Map();
  normalizedSteps.forEach((step) => {
    const depth = getDepth(step.id);
    if (!depthBuckets.has(depth)) depthBuckets.set(depth, []);
    depthBuckets.get(depth).push(step);
  });

  const nodes = normalizedSteps.map((step) => {
    const depth = depthMap.get(step.id) || 0;
    const bucket = depthBuckets.get(depth) || [step];
    const rowIndex = bucket.findIndex((s) => s.id === step.id);

    let y = 140 + rowIndex * 165;
    if (step.branch === "true") y = 70 + rowIndex * 155;
    if (step.branch === "false") y = 260 + rowIndex * 155;
    branchOffsetMap.set(step.id, y);

    return {
      id: step.id,
      type: "workflow",
      position: { x: 60 + depth * 290, y },
      data: {
        type: step.type,
        app: step.app,
        description: step.description,
        config: {
          target: step.target || "",
          conditionRule: step.conditionRule || "",
          retries: 1,
          simulateTransientError: false,
          simulateFailure: false
        }
      }
    };
  });

  const edges = [];
  normalizedSteps.forEach((step) => {
    if (step.parentId && stepMap.has(step.parentId) && step.parentId !== step.id) {
      const parent = stepMap.get(step.parentId);
      const isConditionBranch = parent.type === "condition" && (step.branch === "true" || step.branch === "false");

      edges.push({
        id: `e-${step.parentId}-${step.id}`,
        source: step.parentId,
        target: step.id,
        sourceHandle: isConditionBranch ? step.branch : undefined,
        animated: true,
        label: isConditionBranch ? (step.branch === "true" ? "True" : "False") : undefined,
        data: { branch: isConditionBranch ? step.branch : "next" }
      });
    }
  });

  return { nodes, edges };
}


// --- BLOCK 4: Generate workflow graph from plain-English prompt ---
export async function generateWorkflowFromPrompt(prompt) {
  const ai = getAIClient();

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction:
        "You are an expert automation architect (like n8n and Zapier). Convert the user's plain-English request into a clean, realistic automation workflow. Rules: (1) Step id '1' MUST be a 'trigger' with no parentId. (2) Use 'condition' for any if/else or threshold check, and give it a simple conditionRule like 'amount > 100' or 'plan === \"pro\"'. (3) For branches after a condition, set parentId to the condition's id and branch to 'true' or 'false'; otherwise set branch to 'next'. (4) Use short app names like Website, Stripe, Gmail, Slack, Database, Filter, OpenAI, Discord, HubSpot, Google Sheets. (5) Keep descriptions concise and actionable.",
      responseMimeType: "application/json",
      responseSchema: workflowGenerationSchema
    }
  });

  const parsed = JSON.parse(response.text);
  const { nodes, edges } = stepsToGraph(parsed.steps || []);

  return {
    title: parsed.title || "Untitled Workflow",
    summary: parsed.summary || "",
    steps: parsed.steps || [],
    nodes,
    edges
  };
}


// --- BLOCK 5: Analyze an existing workflow and suggest improvements ---
export async function suggestWorkflowImprovements({ title, nodes = [], edges = [] }) {
  const ai = getAIClient();

  const workflowSummary = JSON.stringify({
    title,
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.data?.type,
      app: n.data?.app,
      description: n.data?.description
    })),
    edges: edges.map((e) => ({
      from: e.source,
      to: e.target,
      branch: e.label || e.sourceHandle || "next"
    }))
  });

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Review this workflow and suggest 3 practical reliability, logging, or notification improvements:\n${workflowSummary}`,
    config: {
      systemInstruction:
        "You are a senior automation reliability engineer. Suggest 3 concise, high-value improvements (e.g., error alerting on Slack, audit logging to Database, confirmation email, input validation filter) that fit directly onto this workflow.",
      responseMimeType: "application/json",
      responseSchema: improvementSchema
    }
  });

  const parsed = JSON.parse(response.text);
  return parsed.suggestions || [];
}
