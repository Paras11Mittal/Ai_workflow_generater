// --- BLOCK 1: Workflow validation rules (triggers, cycles, orphans, conditions) ---
export function validateWorkflow(nodes = [], edges = []) {
  const errors = [];
  const warnings = [];

  if (!Array.isArray(nodes) || nodes.length === 0) {
    errors.push({
      code: "EMPTY_WORKFLOW",
      message: "Workflow must contain at least one step."
    });
    return { valid: false, errors, warnings };
  }

  const nodeMap = new Map(nodes.map((n) => [String(n.id), n]));
  const triggers = nodes.filter((n) => n.data?.type === "trigger");

  if (triggers.length === 0) {
    errors.push({
      code: "MISSING_TRIGGER",
      message: "Workflow must have at least one Trigger node to start."
    });
  } else if (triggers.length > 1) {
    warnings.push({
      code: "MULTIPLE_TRIGGERS",
      message: `Found ${triggers.length} triggers. Usually a workflow starts with a single trigger.`
    });
  }

  // Check node fields & incoming edges on triggers
  const incomingCount = new Map(nodes.map((n) => [String(n.id), 0]));
  const adjacency = new Map(nodes.map((n) => [String(n.id), []]));

  for (const edge of edges) {
    const src = String(edge.source);
    const tgt = String(edge.target);
    if (!nodeMap.has(src) || !nodeMap.has(tgt)) continue;

    if (src === tgt) {
      errors.push({
        code: "SELF_LOOP",
        nodeId: src,
        message: `Node "${nodeMap.get(src)?.data?.app || src}" cannot connect to itself.`
      });
    }

    adjacency.get(src).push(edge);
    incomingCount.set(tgt, (incomingCount.get(tgt) || 0) + 1);
  }

  for (const node of nodes) {
    const id = String(node.id);
    const data = node.data || {};

    if (!data.app || !String(data.app).trim()) {
      errors.push({
        code: "MISSING_APP",
        nodeId: id,
        message: `Step ${id} is missing an App or Service name.`
      });
    }

    if (!data.description || !String(data.description).trim()) {
      warnings.push({
        code: "MISSING_DESCRIPTION",
        nodeId: id,
        message: `Step "${data.app || id}" has an empty description.`
      });
    }

    if (data.type === "trigger" && (incomingCount.get(id) || 0) > 0) {
      errors.push({
        code: "TRIGGER_HAS_INPUT",
        nodeId: id,
        message: `Trigger "${data.app || id}" cannot have incoming connections.`
      });
    }

    if (data.type === "condition" && (adjacency.get(id)?.length || 0) === 0) {
      warnings.push({
        code: "CONDITION_NO_BRANCH",
        nodeId: id,
        message: `Condition "${data.app || id}" has no outgoing branches.`
      });
    }
  }

  // Reachability check from triggers
  if (triggers.length > 0) {
    const visited = new Set();
    const queue = triggers.map((t) => String(t.id));

    while (queue.length > 0) {
      const current = queue.shift();
      if (visited.has(current)) continue;
      visited.add(current);

      for (const edge of adjacency.get(current) || []) {
        const nextId = String(edge.target);
        if (!visited.has(nextId)) queue.push(nextId);
      }
    }

    for (const node of nodes) {
      const id = String(node.id);
      if (!visited.has(id)) {
        warnings.push({
          code: "ORPHAN_NODE",
          nodeId: id,
          message: `Step "${node.data?.app || id}" is disconnected and will never run.`
        });
      }
    }
  }

  // Cycle detection using DFS
  const visitState = new Map(); // 0 = unvisited, 1 = visiting, 2 = done
  let hasCycle = false;

  function dfs(nodeId) {
    if (hasCycle) return;
    visitState.set(nodeId, 1);

    for (const edge of adjacency.get(nodeId) || []) {
      const nextId = String(edge.target);
      const state = visitState.get(nextId) || 0;
      if (state === 1) {
        hasCycle = true;
        return;
      }
      if (state === 0) dfs(nextId);
    }

    visitState.set(nodeId, 2);
  }

  for (const node of nodes) {
    const id = String(node.id);
    if ((visitState.get(id) || 0) === 0) {
      dfs(id);
    }
  }

  if (hasCycle) {
    errors.push({
      code: "CYCLE_DETECTED",
      message: "Workflow contains an infinite loop (circular connection)."
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}


// --- BLOCK 2: Safe expression evaluator for Condition nodes (no eval) ---
function parseLiteral(raw) {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed !== "" && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  return trimmed;
}

export function evaluateCondition(rule = "", payload = {}) {
  const cleanRule = String(rule || "").trim();
  if (!cleanRule) {
    return { matched: true, reason: "No rule specified; defaulting to true branch." };
  }

  const operators = ["===", "!==", "==", "!=", ">=", "<=", ">", "<", "contains"];
  for (const op of operators) {
    const pattern =
      op === "contains"
        ? /^([a-zA-Z0-9_.]+)\s+contains\s+(.+)$/i
        : new RegExp(`^([a-zA-Z0-9_.]+)\\s*${op.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*(.+)$`);

    const match = cleanRule.match(pattern);
    if (!match) continue;

    const fieldPath = match[1].trim();
    const expected = parseLiteral(match[2]);

    // Resolve nested keys like customer.plan
    const actual = fieldPath.split(".").reduce((acc, key) => {
      if (acc && typeof acc === "object" && key in acc) return acc[key];
      return undefined;
    }, payload);

    let matched = false;
    if (op === "===" || op === "==") matched = actual == expected;
    else if (op === "!==" || op === "!=") matched = actual != expected;
    else if (op === ">") matched = Number(actual) > Number(expected);
    else if (op === ">=") matched = Number(actual) >= Number(expected);
    else if (op === "<") matched = Number(actual) < Number(expected);
    else if (op === "<=") matched = Number(actual) <= Number(expected);
    else if (op === "contains") {
      matched = String(actual ?? "").toLowerCase().includes(String(expected).toLowerCase());
    }

    return {
      matched,
      reason: `Evaluated "${fieldPath}" (${JSON.stringify(actual)}) ${op} ${JSON.stringify(expected)} -> ${matched}`
    };
  }

  // Fallback boolean check on payload field name
  if (cleanRule in payload) {
    const matched = Boolean(payload[cleanRule]);
    return {
      matched,
      reason: `Checked payload["${cleanRule}"] -> ${matched}`
    };
  }

  return {
    matched: true,
    reason: `Condition "${cleanRule}" treated as true in simulation mode.`
  };
}


// --- BLOCK 3: Template variable interpolation helper ---
function interpolateText(text, payload) {
  return String(text || "").replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, keyPath) => {
    const value = keyPath.split(".").reduce((acc, key) => {
      if (acc && typeof acc === "object" && key in acc) return acc[key];
      return undefined;
    }, payload);
    return value !== undefined ? String(value) : `{{${keyPath}}}`;
  });
}


// --- BLOCK 4: Step-by-step simulated execution engine with branching & retries ---
export async function executeWorkflow(nodes = [], edges = [], payload = {}) {
  const startedAt = new Date().toISOString();
  const startMs = Date.now();
  const validation = validateWorkflow(nodes, edges);

  if (!validation.valid) {
    return {
      id: `run-${Date.now()}`,
      status: "failed",
      startedAt,
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - startMs,
      validation,
      nodeStatuses: {},
      logs: validation.errors.map((err) => ({
        timestamp: new Date().toISOString(),
        level: "error",
        nodeId: err.nodeId || null,
        app: "Validator",
        status: "failed",
        message: err.message
      }))
    };
  }

  const nodeMap = new Map(nodes.map((n) => [String(n.id), n]));
  const outgoingMap = new Map(nodes.map((n) => [String(n.id), []]));
  for (const edge of edges) {
    const src = String(edge.source);
    if (outgoingMap.has(src)) {
      outgoingMap.get(src).push(edge);
    }
  }

  const nodeStatuses = {};
  for (const node of nodes) {
    nodeStatuses[String(node.id)] = "skipped";
  }

  const logs = [];
  const executed = new Set();
  const triggers = nodes.filter((n) => n.data?.type === "trigger");
  const queue = triggers.map((t) => String(t.id));
  let overallFailed = false;

  while (queue.length > 0) {
    const nodeId = queue.shift();
    if (executed.has(nodeId)) continue;
    const node = nodeMap.get(nodeId);
    if (!node) continue;

    executed.add(nodeId);
    const data = node.data || {};
    const stepStart = Date.now();
    const maxRetries = Math.min(Math.max(Number(data.config?.retries ?? 1), 0), 3);

    // Handle Trigger node
    if (data.type === "trigger") {
      nodeStatuses[nodeId] = "success";
      logs.push({
        timestamp: new Date().toISOString(),
        level: "info",
        nodeId,
        app: data.app,
        type: data.type,
        status: "success",
        durationMs: 12,
        message: `Triggered by ${data.app}: ${interpolateText(data.description, payload)}`
      });

      for (const edge of outgoingMap.get(nodeId) || []) {
        queue.push(String(edge.target));
      }
      continue;
    }

    // Handle Condition node
    if (data.type === "condition") {
      const rule = data.config?.conditionRule || data.conditionRule || data.description;
      const evaluation = evaluateCondition(rule, payload);
      nodeStatuses[nodeId] = "success";

      logs.push({
        timestamp: new Date().toISOString(),
        level: "info",
        nodeId,
        app: data.app,
        type: data.type,
        status: "success",
        durationMs: 8,
        message: `${data.app}: ${evaluation.reason}`
      });

      const outEdges = outgoingMap.get(nodeId) || [];
      for (const edge of outEdges) {
        const branchTag = String(edge.sourceHandle || edge.data?.branch || edge.label || "").toLowerCase();
        if (!branchTag || branchTag === "any") {
          queue.push(String(edge.target));
        } else if (evaluation.matched && (branchTag === "true" || branchTag === "yes")) {
          queue.push(String(edge.target));
        } else if (!evaluation.matched && (branchTag === "false" || branchTag === "no")) {
          queue.push(String(edge.target));
        }
      }
      continue;
    }

    // Handle Action node with retry simulation
    let succeeded = false;
    let attempts = 0;

    while (!succeeded && attempts <= maxRetries) {
      attempts += 1;
      const shouldFailOnce = Boolean(data.config?.simulateTransientError) && attempts === 1;
      const shouldAlwaysFail = Boolean(data.config?.simulateFailure);

      if (shouldAlwaysFail || shouldFailOnce) {
        logs.push({
          timestamp: new Date().toISOString(),
          level: "warn",
          nodeId,
          app: data.app,
          type: data.type,
          status: attempts <= maxRetries ? "retrying" : "failed",
          message:
            attempts <= maxRetries
              ? `${data.app} attempt ${attempts} failed (simulated network timeout). Retrying...`
              : `${data.app} failed permanently after ${attempts} attempt(s).`
        });
      } else {
        succeeded = true;
      }
    }

    if (succeeded) {
      nodeStatuses[nodeId] = "success";
      const targetInfo = data.config?.target ? ` [Target: ${interpolateText(data.config.target, payload)}]` : "";
      logs.push({
        timestamp: new Date().toISOString(),
        level: "info",
        nodeId,
        app: data.app,
        type: data.type,
        status: "success",
        durationMs: Math.max(Date.now() - stepStart, 18),
        message: `Executed ${data.app}: ${interpolateText(data.description, payload)}${targetInfo}${
          attempts > 1 ? ` (recovered on attempt ${attempts})` : ""
        }`
      });

      for (const edge of outgoingMap.get(nodeId) || []) {
        queue.push(String(edge.target));
      }
    } else {
      nodeStatuses[nodeId] = "failed";
      overallFailed = true;
      break;
    }
  }

  const finishedAt = new Date().toISOString();
  return {
    id: `run-${Date.now()}`,
    status: overallFailed ? "failed" : "success",
    startedAt,
    finishedAt,
    durationMs: Math.max(Date.now() - startMs, 25),
    validation,
    nodeStatuses,
    logs
  };
}
