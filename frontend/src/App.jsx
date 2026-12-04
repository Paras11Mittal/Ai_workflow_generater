// --- BLOCK 1: Imports, custom React Flow node registration, and default payload ---
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  ReactFlow,
  useNodesState,
  useEdgesState,
  addEdge,
  Background,
  Controls,
  MiniMap
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./App.css";

import Landing from "./Landing";
import WorkflowNode from "./WorkflowNode";
import NodeInspector from "./components/NodeInspector";
import ExecutionConsole from "./components/ExecutionConsole";
import AuthModal from "./components/AuthModal";
import { api, getSavedAuth, saveAuth } from "./api";
import {
  BrandMarkIcon,
  SparklesIcon,
  PlayIcon,
  SaveIcon,
  PlusIcon,
  TrashIcon,
  FolderIcon,
  UserIcon,
  CheckCircleIcon,
  SidebarIcon
} from "./components/Icons";

const nodeTypes = {
  workflow: WorkflowNode
};

const DEFAULT_PAYLOAD = JSON.stringify(
  {
    customerName: "Alex Rivera",
    customerEmail: "alex@acme.io",
    plan: "pro",
    amount: 150,
    priority: "urgent"
  },
  null,
  2
);

const EXAMPLE_PROMPTS = [
  "When a customer registers, save to Database, email welcome, and notify #growth on Slack.",
  "When a Stripe charge succeeds, if amount > 100 alert #vip-sales on Slack, otherwise log in Google Sheets.",
  "When a support form arrives, if priority is urgent page on-call on Slack, else create a Notion task."
];


// --- BLOCK 2: Auto-layout helper to organize nodes cleanly left-to-right ---
function autoLayoutGraph(nodes, edges) {
  if (nodes.length === 0) return nodes;

  const outgoing = new Map(nodes.map((n) => [n.id, []]));
  edges.forEach((e) => {
    if (outgoing.has(e.source)) outgoing.get(e.source).push(e.target);
  });

  const roots = nodes.filter((n) => n.data?.type === "trigger");
  const queue = (roots.length > 0 ? roots : [nodes[0]]).map((n) => ({ id: n.id, depth: 0 }));
  const depths = new Map();

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    if (depths.has(id) && depths.get(id) >= depth) continue;
    depths.set(id, depth);
    for (const nextId of outgoing.get(id) || []) {
      if (depth < 12) queue.push({ id: nextId, depth: depth + 1 });
    }
  }

  const columns = new Map();
  nodes.forEach((n) => {
    const d = depths.has(n.id) ? depths.get(n.id) : 0;
    if (!columns.has(d)) columns.set(d, []);
    columns.get(d).push(n.id);
  });

  return nodes.map((n) => {
    const d = depths.has(n.id) ? depths.get(n.id) : 0;
    const col = columns.get(d) || [n.id];
    const row = col.indexOf(n.id);
    return {
      ...n,
      position: {
        x: 60 + d * 290,
        y: 70 + row * 165
      }
    };
  });
}


function App() {
  // --- BLOCK 3: Studio state (landing toggle, workflow metadata, graph, console, auth) ---
  const [showLanding, setShowLanding] = useState(true);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  const [user, setUser] = useState(() => getSavedAuth().user);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [workflowId, setWorkflowId] = useState(null);
  const [workflowTitle, setWorkflowTitle] = useState("Untitled Automation");
  const [prompt, setPrompt] = useState("");
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);

  const [templates, setTemplates] = useState([]);
  const [savedWorkflows, setSavedWorkflows] = useState([]);
  const [suggestions, setSuggestions] = useState([]);

  const [payloadText, setPayloadText] = useState(DEFAULT_PAYLOAD);
  const [validation, setValidation] = useState({ valid: true, errors: [], warnings: [] });
  const [runResult, setRunResult] = useState(null);
  const [runHistory, setRunHistory] = useState([]);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [aiImproving, setAiImproving] = useState(false);
  const [bannerError, setBannerError] = useState("");
  const [toast, setToast] = useState("");


  // --- BLOCK 4: Toast notification & initial data loading ---
  function notify(message) {
    setToast(message);
    setTimeout(() => setToast(""), 2800);
  }

  function handleOpenStudio(initialPrompt = "") {
    setShowLanding(false);
    if (initialPrompt) {
      setPrompt(initialPrompt);
    }
  }

  const refreshSavedWorkflows = useCallback(async () => {
    try {
      const res = await api.listWorkflows();
      setSavedWorkflows(res.workflows || []);
    } catch {
      // Keep UI usable even if backend is offline initially
    }
  }, []);

  useEffect(() => {
    async function loadInitialData() {
      try {
        const tplRes = await api.templates();
        const loadedTemplates = tplRes.templates || [];
        setTemplates(loadedTemplates);

        // Load first template on startup so canvas is immediately rich & interactive
        if (loadedTemplates.length > 0) {
          const first = loadedTemplates[0];
          setWorkflowTitle(first.title);
          setPrompt(first.prompt);
          setNodes(first.nodes);
          setEdges(first.edges);
          if (first.samplePayload) {
            setPayloadText(JSON.stringify(first.samplePayload, null, 2));
          }
        }
      } catch {
        setBannerError("Backend server is not reachable on port 5000. Start it with: node server.js");
      }
      await refreshSavedWorkflows();
    }

    loadInitialData();
  }, [refreshSavedWorkflows, setNodes, setEdges]);


  // --- BLOCK 5: Derived selections & React Flow connection handler ---
  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) || null,
    [edges, selectedEdgeId]
  );

  const onConnect = useCallback(
    (connection) => {
      const branch = connection.sourceHandle;
      const isTrue = branch === "true";
      const isFalse = branch === "false";
      const newEdge = {
        ...connection,
        animated: true,
        label: isTrue ? "TRUE" : isFalse ? "FALSE" : undefined,
        className: isTrue ? "edge-true" : isFalse ? "edge-false" : undefined,
        data: { branch: branch || "next" },
        style: isTrue
          ? { stroke: "#5FD38D", strokeWidth: 1.5 }
          : isFalse
            ? { stroke: "#F26B5B", strokeWidth: 1.5 }
            : undefined
      };
      setEdges((eds) => addEdge(newEdge, eds));
    },
    [setEdges]
  );


  // --- BLOCK 6: AI generation, template loading, & saved workflow CRUD ---
  async function handleGenerateWithAI(e) {
    if (e) e.preventDefault();
    setBannerError("");
    if (!prompt.trim()) {
      setBannerError("Describe an automation in plain English before generating.");
      return;
    }

    setGenerating(true);
    try {
      const data = await api.generateWorkflow(prompt.trim());
      setWorkflowId(null);
      setWorkflowTitle(data.title || "AI Generated Workflow");
      setNodes(data.nodes || []);
      setEdges(data.edges || []);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setRunResult(null);
      setRunHistory([]);
      setSuggestions([]);
      setValidation({ valid: true, errors: [], warnings: [] });
      notify("Workflow graph generated.");
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  function handleLoadTemplate(tpl) {
    setBannerError("");
    setWorkflowId(null);
    setWorkflowTitle(tpl.title);
    setPrompt(tpl.prompt);
    setNodes(tpl.nodes);
    setEdges(tpl.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setRunResult(null);
    setRunHistory([]);
    setSuggestions([]);
    if (tpl.samplePayload) {
      setPayloadText(JSON.stringify(tpl.samplePayload, null, 2));
    }
    notify(`Loaded template: ${tpl.title}`);
  }

  async function handleLoadSavedWorkflow(wf) {
    setBannerError("");
    setWorkflowId(wf.id);
    setWorkflowTitle(wf.title);
    setPrompt(wf.prompt || "");
    setNodes(wf.nodes || []);
    setEdges(wf.edges || []);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setRunResult(null);
    setSuggestions([]);
    try {
      const res = await api.listRuns(wf.id);
      setRunHistory(res.runs || []);
    } catch {
      setRunHistory([]);
    }
    notify(`Opened "${wf.title}"`);
  }

  function handleNewBlank() {
    setWorkflowId(null);
    setWorkflowTitle("New Custom Workflow");
    setPrompt("");
    setNodes([]);
    setEdges([]);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setRunResult(null);
    setRunHistory([]);
    setSuggestions([]);
  }

  async function handleSaveWorkflow() {
    setBannerError("");
    if (!workflowTitle.trim()) {
      setBannerError("Give your workflow a title before saving.");
      return;
    }

    setSaving(true);
    // Strip transient visual status flags before saving to database
    const cleanNodes = nodes.map((n) => ({
      ...n,
      data: {
        type: n.data?.type || "action",
        app: n.data?.app || "",
        description: n.data?.description || "",
        config: n.data?.config || {}
      }
    }));

    try {
      if (workflowId) {
        await api.updateWorkflow(workflowId, {
          title: workflowTitle.trim(),
          prompt,
          nodes: cleanNodes,
          edges
        });
        notify("Workflow updated.");
      } else {
        const res = await api.saveWorkflow({
          title: workflowTitle.trim(),
          prompt,
          nodes: cleanNodes,
          edges
        });
        setWorkflowId(res.workflow.id);
        notify("Workflow saved.");
      }
      await refreshSavedWorkflows();
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSavedWorkflow(id, e) {
    e.stopPropagation();
    try {
      await api.deleteWorkflow(id);
      if (workflowId === id) {
        setWorkflowId(null);
        setRunHistory([]);
      }
      await refreshSavedWorkflows();
      notify("Workflow deleted.");
    } catch (err) {
      setBannerError(err.message);
    }
  }


  // --- BLOCK 7: Canvas editing (add/update/delete nodes & edges, AI advisor) ---
  function handleAddNode(type) {
    const nextNum =
      nodes.reduce((max, n) => Math.max(max, Number(n.id) || 0), 0) + 1;
    const id = String(nextNum);
    const defaults = {
      trigger: { app: "Webhook", description: "Trigger event received" },
      action: { app: "Slack", description: "Send notification message" },
      condition: {
        app: "Filter",
        description: "Check condition rule",
        config: { conditionRule: "amount > 100", retries: 0 }
      }
    };

    const newNode = {
      id,
      type: "workflow",
      position: { x: 140 + (nodes.length % 4) * 240, y: 120 + (nodes.length % 3) * 110 },
      data: {
        type,
        app: defaults[type].app,
        description: defaults[type].description,
        config: defaults[type].config || { target: "", retries: 1 }
      }
    };

    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
  }

  function handleUpdateNode(nodeId, patch) {
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id !== nodeId) return n;
        return {
          ...n,
          data: {
            ...n.data,
            ...patch,
            execStatus: "",
            hasError: false
          }
        };
      })
    );
  }

  function handleDeleteNode(nodeId) {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  }

  function handleDeleteEdge(edgeId) {
    setEdges((eds) => eds.filter((e) => e.id !== edgeId));
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
  }

  async function handleImproveWithAI() {
    setBannerError("");
    setAiImproving(true);
    try {
      const res = await api.improveWorkflow({ title: workflowTitle, nodes, edges });
      setSuggestions(res.suggestions || []);
      notify("AI graph audit complete.");
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setAiImproving(false);
    }
  }

  function handleApplySuggestion(item) {
    const nextNum =
      nodes.reduce((max, n) => Math.max(max, Number(n.id) || 0), 0) + 1;
    const newId = String(nextNum);
    const lastNode = nodes[nodes.length - 1];

    const newNode = {
      id: newId,
      type: "workflow",
      position: {
        x: lastNode ? lastNode.position.x + 280 : 120,
        y: lastNode ? lastNode.position.y : 140
      },
      data: {
        type: item.type || "action",
        app: item.app,
        description: item.description,
        config: { target: "", retries: 1 }
      }
    };

    setNodes((nds) => [...nds, newNode]);
    if (lastNode) {
      setEdges((eds) => [
        ...eds,
        { id: `e-${lastNode.id}-${newId}`, source: lastNode.id, target: newId, animated: true }
      ]);
    }
    setSelectedNodeId(newId);
    notify(`Added "${item.app}" step to workflow.`);
  }


  // --- BLOCK 8: Validation & step-by-step simulated execution ---
  async function handleValidate() {
    setBannerError("");
    try {
      const result = await api.validateWorkflow(nodes, edges);
      setValidation(result);
      const errorNodeIds = new Set(
        (result.errors || []).map((e) => e.nodeId).filter(Boolean)
      );

      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          data: { ...n.data, hasError: errorNodeIds.has(n.id) }
        }))
      );

      if (result.valid) {
        notify("Validation passed. Graph ready.");
      } else {
        setBannerError(`Validation found ${result.errors.length} error(s). Inspect Validation tab.`);
      }
      return result;
    } catch (err) {
      setBannerError(err.message);
      return null;
    }
  }

  async function handleExecute() {
    setBannerError("");
    let parsedPayload;
    try {
      parsedPayload = payloadText.trim() ? JSON.parse(payloadText) : {};
    } catch {
      setBannerError("Test Payload JSON is invalid. Fix syntax in the PAYLOAD tab.");
      return;
    }

    setExecuting(true);
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...n.data, execStatus: "running", hasError: false }
      }))
    );

    try {
      const result = await api.executeWorkflow({
        workflowId,
        nodes,
        edges,
        payload: parsedPayload
      });

      setValidation(result.validation || { valid: true, errors: [], warnings: [] });
      setRunResult(result);

      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          data: {
            ...n.data,
            execStatus: result.nodeStatuses?.[n.id] || "skipped"
          }
        }))
      );

      if (workflowId) {
        const historyRes = await api.listRuns(workflowId);
        setRunHistory(historyRes.runs || []);
      }

      notify(
        result.status === "success"
          ? `Run succeeded in ${result.durationMs}ms.`
          : "Run finished with errors. Inspect LOGS."
      );
    } catch (err) {
      setBannerError(err.message);
      setNodes((nds) =>
        nds.map((n) => ({ ...n, data: { ...n.data, execStatus: "" } }))
      );
    } finally {
      setExecuting(false);
    }
  }

  function handleSignOut() {
    saveAuth("", null);
    setUser(null);
    setWorkflowId(null);
    setRunHistory([]);
    refreshSavedWorkflows();
    notify("Switched to Guest workspace.");
  }


  // --- BLOCK 9: Conditional Landing view or 3-column Studio Workbench ---
  if (showLanding) {
    return <Landing onOpenStudio={handleOpenStudio} />;
  }

  const styledEdges = edges.map((edge) => {
    const branch = String(edge.sourceHandle || edge.data?.branch || edge.label || "").toLowerCase();
    const isTrue = branch === "true";
    const isFalse = branch === "false";
    return {
      ...edge,
      label: isTrue ? "TRUE" : isFalse ? "FALSE" : edge.label,
      className: [edge.className, isTrue ? "edge-true" : "", isFalse ? "edge-false" : ""]
        .filter(Boolean)
        .join(" "),
      style: isTrue
        ? { stroke: "#5FD38D", strokeWidth: 1.5 }
        : isFalse
          ? { stroke: "#F26B5B", strokeWidth: 1.5 }
          : edge.style
    };
  });

  const gridClass = [
    "studio-body",
    !leftOpen ? "left-collapsed" : "",
    !rightOpen ? "right-collapsed" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="studio-shell">
      <header className="top-bar">
        <div className="top-left">
          <button
            type="button"
            className="wordmark-btn"
            onClick={() => setShowLanding(true)}
            title="Back to overview"
          >
            <BrandMarkIcon size={16} />
            <span>WORKFLOW//REV</span>
          </button>

          <span className="toolbar-divider" aria-hidden="true" />

          <input
            className="title-input"
            value={workflowTitle}
            onChange={(e) => setWorkflowTitle(e.target.value)}
            aria-label="Workflow title"
          />
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="icon-btn panel-toggle-btn"
            onClick={() => setLeftOpen((v) => !v)}
            aria-label="Toggle left sidebar"
            title="Toggle templates & saved sidebar"
          >
            <SidebarIcon size={14} />
          </button>

          <button type="button" className="secondary-btn" onClick={handleValidate}>
            <CheckCircleIcon size={14} />
            <span>Validate</span>
          </button>

          <button
            type="button"
            className="secondary-btn"
            onClick={handleSaveWorkflow}
            disabled={saving}
          >
            <SaveIcon size={14} />
            <span>{saving ? "Saving..." : workflowId ? "Update" : "Save"}</span>
          </button>

          <button
            type="button"
            className="primary-btn"
            onClick={handleExecute}
            disabled={executing}
          >
            <PlayIcon size={13} />
            <span>{executing ? "Running..." : "Run"}</span>
          </button>

          {user ? (
            <button
              type="button"
              className="user-pill"
              onClick={handleSignOut}
              title="Click to sign out"
            >
              <UserIcon size={13} />
              <span>{user.name}</span>
            </button>
          ) : (
            <button
              type="button"
              className="user-pill"
              onClick={() => setShowAuthModal(true)}
            >
              <UserIcon size={13} />
              <span>Guest</span>
            </button>
          )}

          <button
            type="button"
            className="icon-btn panel-toggle-btn"
            onClick={() => setRightOpen((v) => !v)}
            aria-label="Toggle inspector panel"
            title="Toggle inspector panel"
          >
            <SidebarIcon size={14} />
          </button>
        </div>
      </header>

      {toast && <div className="toast-banner" role="status">{toast}</div>}
      {bannerError && (
        <div className="top-error-banner" role="alert">
          <span className="err-prefix">[ERR]</span>
          <span>{bannerError}</span>
        </div>
      )}

      <div className={gridClass}>
        {leftOpen && (
          <aside className="left-sidebar" aria-label="Templates and saved workflows">
            <button
              type="button"
              className="secondary-btn full-width"
              onClick={handleNewBlank}
            >
              <PlusIcon size={14} />
              <span>New Blank Graph</span>
            </button>

            <div className="sidebar-section">
              <h4>STARTER TEMPLATES</h4>
              <div className="sidebar-list">
                {templates.map((tpl) => (
                  <button
                    type="button"
                    key={tpl.id}
                    className={`sidebar-item ${
                      !workflowId && workflowTitle === tpl.title ? "active" : ""
                    }`}
                    onClick={() => handleLoadTemplate(tpl)}
                  >
                    <span className="sidebar-item-title">{tpl.title}</span>
                    <span className="sidebar-tag">{tpl.category}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="sidebar-section">
              <h4>
                <FolderIcon size={12} />
                <span>SAVED WORKFLOWS [{savedWorkflows.length}]</span>
              </h4>
              {savedWorkflows.length === 0 ? (
                <p className="sidebar-empty">// none saved yet</p>
              ) : (
                <div className="sidebar-list">
                  {savedWorkflows.map((wf) => (
                    <div
                      key={wf.id}
                      className={`sidebar-item saved-row ${workflowId === wf.id ? "active" : ""}`}
                      onClick={() => handleLoadSavedWorkflow(wf)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") handleLoadSavedWorkflow(wf);
                      }}
                    >
                      <div className="saved-meta">
                        <span className="sidebar-item-title">{wf.title}</span>
                        <span className="sidebar-sub">{wf.nodes?.length || 0} nodes</span>
                      </div>
                      <button
                        type="button"
                        className="icon-danger-btn"
                        onClick={(e) => handleDeleteSavedWorkflow(wf.id, e)}
                        aria-label={`Delete ${wf.title}`}
                        title="Delete saved workflow"
                      >
                        <TrashIcon size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}

        <main className="center-workspace">
          <form className="prompt-bar" onSubmit={handleGenerateWithAI}>
            <input
              type="text"
              aria-label="Workflow prompt in plain English"
              className="prompt-input"
              placeholder="Describe an automation in plain English..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button
              type="submit"
              className="ai-generate-btn"
              disabled={generating}
            >
              <SparklesIcon size={14} />
              <span>{generating ? "Parsing..." : "Generate"}</span>
            </button>
          </form>

          <div className="canvas-toolbar">
            <span className="toolbar-label">INSERT NODE</span>
            <button
              type="button"
              className="chip-btn trigger"
              onClick={() => handleAddNode("trigger")}
            >
              + TRIGGER
            </button>
            <button
              type="button"
              className="chip-btn action"
              onClick={() => handleAddNode("action")}
            >
              + ACTION
            </button>
            <button
              type="button"
              className="chip-btn condition"
              onClick={() => handleAddNode("condition")}
            >
              + IF
            </button>
            <button
              type="button"
              className="chip-btn neutral"
              onClick={() => setNodes((nds) => autoLayoutGraph(nds, edges))}
            >
              AUTO-LAYOUT
            </button>
          </div>

          <div className="canvas-area">
            <ReactFlow
              nodes={nodes}
              edges={styledEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => {
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
              }}
              onEdgeClick={(_, edge) => {
                setSelectedEdgeId(edge.id);
                setSelectedNodeId(null);
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
              }}
              nodeTypes={nodeTypes}
              forceColorMode="dark"
              fitView
            >
              <Background color="#2A3036" gap={20} size={1} />
              <Controls />
              <MiniMap
                pannable
                zoomable
                maskColor="rgba(14, 16, 18, 0.78)"
                nodeColor={(n) => {
                  if (n.data?.type === "trigger") return "#5FD38D";
                  if (n.data?.type === "condition") return "#F2B84B";
                  return "#8B9199";
                }}
              />
            </ReactFlow>

            {generating && (
              <div className="parsing-overlay" role="status" aria-live="polite">
                <div className="parsing-card">
                  <div className="parsing-header">GEMINI // PARSING PROMPT</div>
                  <div className="parsing-line line-1">[01] parsing natural language...</div>
                  <div className="parsing-line line-2">[02] extracting trigger, conditions &amp; actions...</div>
                  <div className="parsing-line line-3">[03] building directed workflow graph...</div>
                </div>
              </div>
            )}

            {!generating && nodes.length === 0 && (
              <div className="empty-canvas-overlay">
                <div className="empty-canvas-card">
                  <p className="panel-eyebrow">EMPTY WORKBENCH</p>
                  <p className="empty-hint">
                    // describe an automation above, insert a node, or load an example prompt:
                  </p>
                  <div className="empty-examples">
                    {EXAMPLE_PROMPTS.map((ex, i) => (
                      <button
                        type="button"
                        key={i}
                        className="example-prompt-btn"
                        onClick={() => setPrompt(ex)}
                      >
                        <span className="example-idx">{String(i + 1).padStart(2, "0")}</span>
                        <span>{ex}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <ExecutionConsole
            validation={validation}
            runResult={runResult}
            runHistory={runHistory}
            payloadText={payloadText}
            onPayloadChange={setPayloadText}
            onSelectNodeById={(id) => {
              setSelectedNodeId(id);
              setSelectedEdgeId(null);
            }}
          />
        </main>

        {rightOpen && (
          <NodeInspector
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            onUpdateNode={handleUpdateNode}
            onDeleteNode={handleDeleteNode}
            onDeleteEdge={handleDeleteEdge}
            suggestions={suggestions}
            aiImproving={aiImproving}
            onImproveWithAI={handleImproveWithAI}
            onApplySuggestion={handleApplySuggestion}
          />
        )}
      </div>

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={(authedUser) => {
            setUser(authedUser);
            refreshSavedWorkflows();
            notify(`Signed in as ${authedUser.name}`);
          }}
        />
      )}
    </div>
  );
}

export default App;
