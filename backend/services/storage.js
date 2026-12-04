// --- BLOCK 1: Imports and local JSON storage paths ---
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const DEFAULT_DB = {
  users: [],
  workflows: [],
  runs: []
};


// --- BLOCK 2: Optional MongoDB connection (falls back cleanly to JSON file) ---
let mongoModels = null;
let storageMode = "json-file";

export async function initStorage() {
  const mongoUri = process.env.MONGODB_URI;

  if (mongoUri) {
    try {
      const mongooseModule = await import("mongoose");
      const mongoose = mongooseModule.default;
      await mongoose.connect(mongoUri);

      const workflowSchema = new mongoose.Schema(
        {
          id: { type: String, required: true, unique: true },
          ownerId: { type: String, default: "guest" },
          title: { type: String, required: true },
          prompt: { type: String, default: "" },
          summary: { type: String, default: "" },
          nodes: { type: Array, default: [] },
          edges: { type: Array, default: [] }
        },
        { timestamps: true }
      );

      const runSchema = new mongoose.Schema({
        id: { type: String, required: true, unique: true },
        workflowId: { type: String, required: true },
        status: { type: String, required: true },
        durationMs: { type: Number, default: 0 },
        payload: { type: Object, default: {} },
        logs: { type: Array, default: [] },
        createdAt: { type: String, required: true }
      });

      const userSchema = new mongoose.Schema({
        id: { type: String, required: true, unique: true },
        name: { type: String, required: true },
        email: { type: String, required: true, unique: true },
        passwordHash: { type: String, required: true },
        createdAt: { type: String, required: true }
      });

      mongoModels = {
        Workflow: mongoose.models.Workflow || mongoose.model("Workflow", workflowSchema),
        Run: mongoose.models.Run || mongoose.model("Run", runSchema),
        User: mongoose.models.User || mongoose.model("User", userSchema)
      };
      storageMode = "mongodb";
      console.log("Storage connected: MongoDB");
      return;
    } catch (err) {
      console.warn("MongoDB connection unavailable, using local JSON storage:", err.message);
    }
  }

  await ensureJsonDb();
  storageMode = "json-file";
  console.log("Storage ready: local JSON file (backend/data/db.json)");
}

export function getStorageMode() {
  return storageMode;
}


// --- BLOCK 3: File-based JSON database helpers ---
async function ensureJsonDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), "utf-8");
  }
}

async function readDb() {
  await ensureJsonDb();
  const raw = await fs.readFile(DB_FILE, "utf-8");
  try {
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      workflows: Array.isArray(parsed.workflows) ? parsed.workflows : [],
      runs: Array.isArray(parsed.runs) ? parsed.runs : []
    };
  } catch {
    return { ...DEFAULT_DB };
  }
}

async function writeDb(db) {
  await ensureJsonDb();
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
}


// --- BLOCK 4: Workflow CRUD operations ---
export async function listWorkflows(ownerId = "guest") {
  if (mongoModels) {
    const docs = await mongoModels.Workflow.find({ ownerId }).sort({ updatedAt: -1 }).lean();
    return docs;
  }
  const db = await readDb();
  return db.workflows
    .filter((w) => w.ownerId === ownerId || (!w.ownerId && ownerId === "guest"))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export async function getWorkflowById(id) {
  if (mongoModels) {
    return mongoModels.Workflow.findOne({ id }).lean();
  }
  const db = await readDb();
  return db.workflows.find((w) => w.id === id) || null;
}

export async function createWorkflow(workflow) {
  const now = new Date().toISOString();
  const record = {
    ...workflow,
    createdAt: now,
    updatedAt: now
  };

  if (mongoModels) {
    await mongoModels.Workflow.create(record);
    return record;
  }

  const db = await readDb();
  db.workflows.push(record);
  await writeDb(db);
  return record;
}

export async function updateWorkflow(id, updates) {
  const now = new Date().toISOString();

  if (mongoModels) {
    return mongoModels.Workflow.findOneAndUpdate(
      { id },
      { ...updates, updatedAt: now },
      { new: true }
    ).lean();
  }

  const db = await readDb();
  const index = db.workflows.findIndex((w) => w.id === id);
  if (index === -1) return null;

  db.workflows[index] = {
    ...db.workflows[index],
    ...updates,
    id,
    updatedAt: now
  };
  await writeDb(db);
  return db.workflows[index];
}

export async function deleteWorkflow(id) {
  if (mongoModels) {
    const res = await mongoModels.Workflow.deleteOne({ id });
    await mongoModels.Run.deleteMany({ workflowId: id });
    return res.deletedCount > 0;
  }

  const db = await readDb();
  const initialLen = db.workflows.length;
  db.workflows = db.workflows.filter((w) => w.id !== id);
  db.runs = db.runs.filter((r) => r.workflowId !== id);
  await writeDb(db);
  return db.workflows.length < initialLen;
}


// --- BLOCK 5: Execution run log operations ---
export async function saveRunLog(run) {
  if (mongoModels) {
    await mongoModels.Run.create(run);
    return run;
  }
  const db = await readDb();
  db.runs.unshift(run);
  db.runs = db.runs.slice(0, 100);
  await writeDb(db);
  return run;
}

export async function listRunsByWorkflow(workflowId) {
  if (mongoModels) {
    return mongoModels.Run.find({ workflowId }).sort({ createdAt: -1 }).limit(20).lean();
  }
  const db = await readDb();
  return db.runs.filter((r) => r.workflowId === workflowId).slice(0, 20);
}


// --- BLOCK 6: User persistence helpers ---
export async function findUserByEmail(email) {
  const normalized = email.trim().toLowerCase();
  if (mongoModels) {
    return mongoModels.User.findOne({ email: normalized }).lean();
  }
  const db = await readDb();
  return db.users.find((u) => u.email === normalized) || null;
}

export async function createUser(user) {
  const record = {
    ...user,
    email: user.email.trim().toLowerCase(),
    createdAt: new Date().toISOString()
  };

  if (mongoModels) {
    await mongoModels.User.create(record);
    return record;
  }

  const db = await readDb();
  db.users.push(record);
  await writeDb(db);
  return record;
}
