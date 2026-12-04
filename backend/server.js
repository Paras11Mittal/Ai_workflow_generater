// --- BLOCK 1: Load environment secrets and import core modules ---
import "dotenv/config";
import express from "express";
import cors from "cors";
import crypto from "crypto";
import {
  initStorage,
  getStorageMode,
  listWorkflows,
  getWorkflowById,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
  saveRunLog,
  listRunsByWorkflow,
  findUserByEmail,
  createUser
} from "./services/storage.js";
import { validateWorkflow, executeWorkflow } from "./services/workflowEngine.js";
import { generateWorkflowFromPrompt, suggestWorkflowImprovements } from "./services/aiService.js";
import { hashPassword, verifyPassword, createAuthToken, attachUser } from "./services/authService.js";
import { WORKFLOW_TEMPLATES } from "./data/templates.js";

const app = express();
const PORT = process.env.PORT || 5000;


// --- BLOCK 2: Middleware (CORS, JSON body parsing, optional workspace auth) ---
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(attachUser);


// --- BLOCK 3: Health & templates routes ---
app.get("/", (req, res) => {
  res.json({
    status: "running",
    message: "AI Workflow Reverse Engineer backend is alive!",
    storage: getStorageMode(),
    aiReady: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    storage: getStorageMode(),
    aiReady: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString()
  });
});

app.get("/api/templates", (req, res) => {
  res.json({ templates: WORKFLOW_TEMPLATES });
});


// --- BLOCK 4: Optional user authentication routes ---
app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({
        error: "Name, valid email, and a password of at least 6 characters are required."
      });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const user = await createUser({
      id: `usr-${crypto.randomUUID()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: hashPassword(password)
    });

    const token = createAuthToken(user);
    res.status(201).json({
      token,
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = createAuthToken(user);
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (err) {
    next(err);
  }
});


// --- BLOCK 5: AI workflow generation & improvement routes ---
app.post("/api/workflow", async (req, res) => {
  const prompt = req.body && req.body.prompt;

  if (!prompt || typeof prompt !== "string" || prompt.trim() === "") {
    return res.status(400).json({
      error: "Please enter a workflow description."
    });
  }

  try {
    const generated = await generateWorkflowFromPrompt(prompt.trim());
    res.json({
      receivedPrompt: prompt.trim(),
      title: generated.title,
      summary: generated.summary,
      steps: generated.steps,
      nodes: generated.nodes,
      edges: generated.edges
    });
  } catch (error) {
    console.error("Gemini API error:", error);
    res.status(500).json({
      error: "AI failed to generate workflow. Check your GEMINI_API_KEY and try again."
    });
  }
});

app.post("/api/workflows/improve", async (req, res) => {
  const { title, nodes, edges } = req.body || {};

  if (!Array.isArray(nodes) || nodes.length === 0) {
    return res.status(400).json({ error: "Add at least one node before asking AI for suggestions." });
  }

  try {
    const suggestions = await suggestWorkflowImprovements({ title, nodes, edges });
    res.json({ suggestions });
  } catch (error) {
    console.error("Gemini improve error:", error);
    res.status(500).json({ error: "AI could not analyze this workflow right now." });
  }
});


// --- BLOCK 6: Validation & simulated execution routes ---
app.post("/api/workflows/validate", (req, res) => {
  const { nodes = [], edges = [] } = req.body || {};
  const result = validateWorkflow(nodes, edges);
  res.json(result);
});

app.post("/api/workflows/execute", async (req, res, next) => {
  try {
    const { workflowId, nodes = [], edges = [], payload = {} } = req.body || {};
    const runResult = await executeWorkflow(nodes, edges, payload);

    if (workflowId) {
      await saveRunLog({
        id: runResult.id,
        workflowId,
        status: runResult.status,
        durationMs: runResult.durationMs,
        payload,
        logs: runResult.logs,
        createdAt: runResult.startedAt
      });
    }

    res.json(runResult);
  } catch (err) {
    next(err);
  }
});


// --- BLOCK 7: Saved workflow CRUD & run history routes ---
app.get("/api/workflows", async (req, res, next) => {
  try {
    const workflows = await listWorkflows(req.user.id);
    res.json({ workflows });
  } catch (err) {
    next(err);
  }
});

app.get("/api/workflows/:id", async (req, res, next) => {
  try {
    const workflow = await getWorkflowById(req.params.id);
    if (!workflow) {
      return res.status(404).json({ error: "Workflow not found." });
    }
    res.json({ workflow });
  } catch (err) {
    next(err);
  }
});

app.post("/api/workflows", async (req, res, next) => {
  try {
    const { title, prompt = "", summary = "", nodes = [], edges = [] } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: "Workflow title is required." });
    }

    const created = await createWorkflow({
      id: `wf-${crypto.randomUUID()}`,
      ownerId: req.user.id,
      title: String(title).trim(),
      prompt,
      summary,
      nodes,
      edges
    });

    res.status(201).json({ workflow: created });
  } catch (err) {
    next(err);
  }
});

app.put("/api/workflows/:id", async (req, res, next) => {
  try {
    const { title, prompt, summary, nodes, edges } = req.body || {};
    const updated = await updateWorkflow(req.params.id, {
      ...(title !== undefined ? { title: String(title).trim() } : {}),
      ...(prompt !== undefined ? { prompt } : {}),
      ...(summary !== undefined ? { summary } : {}),
      ...(nodes !== undefined ? { nodes } : {}),
      ...(edges !== undefined ? { edges } : {})
    });

    if (!updated) {
      return res.status(404).json({ error: "Workflow not found." });
    }
    res.json({ workflow: updated });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/workflows/:id", async (req, res, next) => {
  try {
    const deleted = await deleteWorkflow(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Workflow not found." });
    }
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

app.get("/api/workflows/:id/runs", async (req, res, next) => {
  try {
    const runs = await listRunsByWorkflow(req.params.id);
    res.json({ runs });
  } catch (err) {
    next(err);
  }
});


// --- BLOCK 8: 404 & global error handling, then start server ---
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((err, req, res, next) => {
  console.error("Unhandled server error:", err);
  res.status(500).json({ error: "Internal server error." });
});

await initStorage();

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
