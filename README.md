# AI Workflow Reverse Engineer

Turn plain-English automation descriptions into **interactive visual flowcharts**, validate workflow rules, customize nodes and conditional branches, save workflows, and run step-by-step simulations with live execution logs.

---

## Architecture

```text
+-------------------------------------------------------+
|              FRONTEND (React + Vite)                  |
|  - @xyflow/react Interactive Node & Branch Flowchart  |
|  - Node & Edge Inspector + AI Advisor                 |
|  - Starter Templates, Saved Workflows, Auth Modal     |
|  - Execution Console (Logs, Payload JSON, Validation) |
+---------------------------+---------------------------+
                            |  REST API (JSON + Bearer Auth)
                            v
+-------------------------------------------------------+
|              BACKEND (Node.js + Express)              |
|  - /api/workflow          (Gemini English -> Graph)   |
|  - /api/workflows/improve (Gemini Reliability Audit)  |
|  - /api/workflows/validate (Trigger/Cycle/Orphan)     |
|  - /api/workflows/execute  (Branching + Retries)      |
|  - /api/workflows         (CRUD + Run History)        |
|  - /api/auth/*            (Scrypt + HMAC Tokens)      |
+-------------+---------------------------+-------------+
              |                           |
              v                           v
+---------------------------+   +-----------------------+
|  Google Gemini API        |   |  Storage Layer        |
|  (gemini-3.5-flash-lite)  |   |  MongoDB (MONGODB_URI)|
|  Structured JSON Schema   |   |  or local JSON file   |
+---------------------------+   +-----------------------+
```

---

## Quick Start (Local Development)

### 1. Configure Backend Environment
Inside `backend/`, copy `.env.example` to `.env` and add your Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey):

```env
GEMINI_API_KEY=your_gemini_api_key_here
PORT=5000
# Optional: connect MongoDB Atlas instead of local backend/data/db.json
# MONGODB_URI=mongodb+srv://...
```

### 2. Install Dependencies
```bash
# Terminal 1 (Backend)
cd backend
npm install
node server.js

# Terminal 2 (Frontend)
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Key Features

1. **AI Plain-English → Visual Flowchart:** Converts natural-language requests into structured **Trigger**, **Condition**, and **Action** nodes with True/False branches using Gemini structured JSON output.
2. **Interactive Studio Canvas:** Drag nodes, connect handles, add/delete triggers/actions/conditions, auto-layout the graph, and zoom/pan with `@xyflow/react`.
3. **Node & Branch Inspector:** Click any node to edit its service, description, target, condition rule (e.g., `amount > 100`), and retry count (`0–3`), or click **AI Suggest Improvements** for automated reliability recommendations.
4. **Validation & Execution Simulator:** Detects missing triggers, circular loops, and disconnected nodes, then simulates step-by-step runs against a customizable JSON payload with conditional branching, `{{variable}}` interpolation, and automatic retry recovery.
5. **Persistence & Optional Auth:** Saves workflows and run logs automatically (to MongoDB when `MONGODB_URI` is set, or `backend/data/db.json` locally) with optional workspace sign-in.

---

## Testing

```bash
# Run backend engine & storage unit tests
node --test backend/tests/engine.test.js

# Run frontend lint and production build
cd frontend
npm run lint
npm run build
```

---

## Deployment Checklist

1. **Backend (Render / Railway / Fly.io):**
   - Root directory: `backend`
   - Start command: `node server.js`
   - Environment variables: `GEMINI_API_KEY`, `MONGODB_URI`, `AUTH_SECRET`, `PORT`
2. **Frontend (Vercel / Netlify):**
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Environment variable: `VITE_API_URL=https://your-backend-url.com`
