// --- BLOCK 1: Load .env key and import Gemini + Schema Type helpers ---
import "dotenv/config";
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI();


// --- BLOCK 2: Define the exact JSON shape Gemini must return ---
const workflowSchema = {
  type: Type.OBJECT,
  properties: {
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.INTEGER },
          type: { type: Type.STRING, enum: ["trigger", "action"] },
          app: { type: Type.STRING },
          description: { type: Type.STRING }
        },
        required: ["id", "type", "app", "description"]
      }
    }
  },
  required: ["steps"]
};


// --- BLOCK 3: Ask Gemini to convert plain English into workflow steps ---
async function generateWorkflow(userPrompt) {
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: userPrompt,
    config: {
      systemInstruction:
        "You are an automation architect. Convert the user's plain-English request into ordered workflow steps. The first step must be a trigger, and the rest must be actions. Use short app names (like Website, Gmail, Slack, Stripe, Database) and concise descriptions.",
      responseMimeType: "application/json",
      responseSchema: workflowSchema
    }
  });

  const data = JSON.parse(response.text);
  console.log(data.steps);
}


// --- BLOCK 4: Test it with a brand-new workflow description ---
generateWorkflow(
  "Whenever someone buys a product on Stripe, create an invoice, save the order in Airtable, and send a thank-you email."
);