// --- BLOCK 1: Node & Edge Configuration Panel + Numbered AI Suggestions ---
import { TrashIcon, WandIcon, PlusIcon } from "./Icons";

export default function NodeInspector({
  selectedNode,
  selectedEdge,
  onUpdateNode,
  onDeleteNode,
  onDeleteEdge,
  suggestions,
  aiImproving,
  onImproveWithAI,
  onApplySuggestion
}) {
  if (selectedNode) {
    const data = selectedNode.data || {};
    const config = data.config || {};

    return (
      <aside className="inspector-panel" aria-label="Node inspector">
        <div className="panel-header">
          <div>
            <p className="panel-eyebrow">INSPECTOR // NODE #{selectedNode.id}</p>
            <h3>{data.app || "Configure Step"}</h3>
          </div>
          <button
            type="button"
            className="icon-danger-btn"
            onClick={() => onDeleteNode(selectedNode.id)}
            aria-label="Delete selected node"
            title="Delete this node"
          >
            <TrashIcon size={14} />
          </button>
        </div>

        <div className="form-group">
          <label htmlFor="node-type-select">STEP TYPE</label>
          <select
            id="node-type-select"
            value={data.type || "action"}
            onChange={(e) => onUpdateNode(selectedNode.id, { type: e.target.value })}
          >
            <option value="trigger">Trigger (Starts workflow)</option>
            <option value="action">Action (Performs task)</option>
            <option value="condition">Condition (If / Else branch)</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="node-app-input">APP OR SERVICE</label>
          <input
            id="node-app-input"
            type="text"
            value={data.app || ""}
            placeholder="Stripe, Gmail, Slack..."
            onChange={(e) => onUpdateNode(selectedNode.id, { app: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label htmlFor="node-desc-input">DESCRIPTION</label>
          <textarea
            id="node-desc-input"
            rows={3}
            value={data.description || ""}
            placeholder="Describe step behavior (supports {{variables}})"
            onChange={(e) => onUpdateNode(selectedNode.id, { description: e.target.value })}
          />
        </div>

        {data.type === "condition" ? (
          <div className="form-group">
            <label htmlFor="node-rule-input">CONDITION RULE</label>
            <input
              id="node-rule-input"
              type="text"
              value={config.conditionRule || ""}
              placeholder='amount > 100 or plan === "pro"'
              onChange={(e) =>
                onUpdateNode(selectedNode.id, {
                  config: { ...config, conditionRule: e.target.value }
                })
              }
            />
            <span className="field-hint">
              Evaluated against Test Payload during simulation.
            </span>
          </div>
        ) : (
          <div className="form-group">
            <label htmlFor="node-target-input">TARGET / CHANNEL / TABLE</label>
            <input
              id="node-target-input"
              type="text"
              value={config.target || ""}
              placeholder="#alerts, customers_table, {{customerEmail}}"
              onChange={(e) =>
                onUpdateNode(selectedNode.id, {
                  config: { ...config, target: e.target.value }
                })
              }
            />
          </div>
        )}

        {data.type === "action" && (
          <>
            <div className="form-group">
              <label htmlFor="node-retries-input">RETRY ATTEMPTS (0-3)</label>
              <input
                id="node-retries-input"
                type="number"
                min={0}
                max={3}
                value={config.retries ?? 1}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, {
                    config: { ...config, retries: Number(e.target.value) }
                  })
                }
              />
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(config.simulateTransientError)}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, {
                    config: { ...config, simulateTransientError: e.target.checked }
                  })
                }
              />
              <span>Simulate temporary error (tests auto-retry)</span>
            </label>
          </>
        )}
      </aside>
    );
  }

  if (selectedEdge) {
    return (
      <aside className="inspector-panel" aria-label="Edge inspector">
        <div className="panel-header">
          <div>
            <p className="panel-eyebrow">INSPECTOR // EDGE</p>
            <h3>{selectedEdge.id}</h3>
          </div>
        </div>
        <p className="panel-muted">
          Connects node <code>{selectedEdge.source}</code> to node{" "}
          <code>{selectedEdge.target}</code>
          {selectedEdge.label ? ` [${selectedEdge.label}]` : ""}.
        </p>
        <button
          type="button"
          className="danger-outline-btn"
          onClick={() => onDeleteEdge(selectedEdge.id)}
        >
          <TrashIcon size={14} />
          <span>Remove Connection</span>
        </button>
      </aside>
    );
  }

  return (
    <aside className="inspector-panel" aria-label="AI advisor and inspector">
      <div className="panel-header">
        <div>
          <p className="panel-eyebrow">INSPECTOR // STANDBY</p>
          <h3>No node selected</h3>
        </div>
      </div>
      <p className="panel-muted">
        Select a node on the canvas to edit its service, rule, target, or retry policy.
      </p>

      <div className="ai-advisor-box">
        <div className="advisor-head">
          <span>AI GRAPH AUDIT</span>
        </div>
        <button
          type="button"
          className="secondary-btn full-width"
          onClick={onImproveWithAI}
          disabled={aiImproving}
        >
          <WandIcon size={14} />
          <span>{aiImproving ? "Analyzing graph..." : "Suggest Improvements"}</span>
        </button>

        {suggestions.length > 0 && (
          <div className="suggestions-list">
            {suggestions.map((item, idx) => (
              <div key={idx} className="suggestion-row">
                <div className="suggestion-num">
                  {String(idx + 1).padStart(2, "0")}
                </div>
                <div className="suggestion-content">
                  <div className="suggestion-top">
                    <strong>{item.title}</strong>
                    <span className={`priority-pill ${item.priority}`}>
                      {item.priority}
                    </span>
                  </div>
                  <p>{item.reason}</p>
                  <button
                    type="button"
                    className="mini-add-btn"
                    onClick={() => onApplySuggestion(item)}
                  >
                    <PlusIcon size={12} />
                    <span>Add {item.app}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
