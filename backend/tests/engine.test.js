// --- BLOCK 1: Automated tests for validation, execution engine, and auth ---
import test from "node:test";
import assert from "node:assert/strict";
import { validateWorkflow, executeWorkflow, evaluateCondition } from "../services/workflowEngine.js";
import { hashPassword, verifyPassword, createAuthToken, verifyAuthToken } from "../services/authService.js";
import {
  initStorage,
  createWorkflow,
  getWorkflowById,
  updateWorkflow,
  deleteWorkflow,
  saveRunLog,
  listRunsByWorkflow
} from "../services/storage.js";
import { WORKFLOW_TEMPLATES } from "../data/templates.js";

test("validateWorkflow accepts a valid starter template", () => {
  const tpl = WORKFLOW_TEMPLATES[0];
  const result = validateWorkflow(tpl.nodes, tpl.edges);
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
});

test("validateWorkflow rejects missing trigger and detects cycles", () => {
  const noTrigger = validateWorkflow(
    [{ id: "1", data: { type: "action", app: "Slack", description: "Ping" } }],
    []
  );
  assert.equal(noTrigger.valid, false);
  assert.ok(noTrigger.errors.some((e) => e.code === "MISSING_TRIGGER"));

  const cyclic = validateWorkflow(
    [
      { id: "1", data: { type: "trigger", app: "Web", description: "Start" } },
      { id: "2", data: { type: "action", app: "A", description: "Step A" } },
      { id: "3", data: { type: "action", app: "B", description: "Step B" } }
    ],
    [
      { id: "e1", source: "1", target: "2" },
      { id: "e2", source: "2", target: "3" },
      { id: "e3", source: "3", target: "2" }
    ]
  );
  assert.equal(cyclic.valid, false);
  assert.ok(cyclic.errors.some((e) => e.code === "CYCLE_DETECTED"));
});

test("evaluateCondition handles numeric, equality, and contains rules", () => {
  assert.equal(evaluateCondition("amount > 100", { amount: 250 }).matched, true);
  assert.equal(evaluateCondition("amount > 100", { amount: 50 }).matched, false);
  assert.equal(evaluateCondition('plan === "pro"', { plan: "pro" }).matched, true);
  assert.equal(evaluateCondition("email contains @acme.io", { email: "a@acme.io" }).matched, true);
});

test("executeWorkflow follows True branch and recovers from simulated transient failure", async () => {
  const stripeTpl = WORKFLOW_TEMPLATES[1];
  const run = await executeWorkflow(stripeTpl.nodes, stripeTpl.edges, {
    customerEmail: "vip@acme.io",
    amount: 250,
    currency: "USD"
  });

  assert.equal(run.status, "success");
  assert.equal(run.nodeStatuses["1"], "success");
  assert.equal(run.nodeStatuses["2"], "success");
  assert.equal(run.nodeStatuses["3"], "success");
  assert.equal(run.nodeStatuses["4"], "skipped");
  assert.ok(run.logs.some((l) => l.status === "retrying"));
});

test("authService hashes passwords and verifies signed tokens", () => {
  const hash = hashPassword("supersecret123");
  assert.equal(verifyPassword("supersecret123", hash), true);
  assert.equal(verifyPassword("wrongpass", hash), false);

  const token = createAuthToken({ id: "u1", name: "Alex", email: "alex@example.com" });
  const decoded = verifyAuthToken(token);
  assert.equal(decoded.id, "u1");
  assert.equal(verifyAuthToken(`${token}tampered`), null);
});

test("storage persists, updates, logs runs, and deletes workflows cleanly", async () => {
  await initStorage();
  const testId = `wf-test-${Date.now()}`;

  const created = await createWorkflow({
    id: testId,
    ownerId: "guest",
    title: "Test Workflow",
    prompt: "Test prompt",
    nodes: WORKFLOW_TEMPLATES[0].nodes,
    edges: WORKFLOW_TEMPLATES[0].edges
  });
  assert.equal(created.id, testId);

  const fetched = await getWorkflowById(testId);
  assert.equal(fetched.title, "Test Workflow");

  const updated = await updateWorkflow(testId, { title: "Updated Workflow" });
  assert.equal(updated.title, "Updated Workflow");

  await saveRunLog({
    id: `run-test-${Date.now()}`,
    workflowId: testId,
    status: "success",
    durationMs: 25,
    payload: {},
    logs: [],
    createdAt: new Date().toISOString()
  });

  const runs = await listRunsByWorkflow(testId);
  assert.equal(runs.length, 1);

  const deleted = await deleteWorkflow(testId);
  assert.equal(deleted, true);
  assert.equal(await getWorkflowById(testId), null);
});
