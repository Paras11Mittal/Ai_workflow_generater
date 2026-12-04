// --- BLOCK 1: Terminal-style Bottom Console (Logs, Payload, Validation, History) ---
import { useState } from "react";
import { AlertIcon, CheckCircleIcon, XIcon } from "./Icons";

export default function ExecutionConsole({
  validation,
  runResult,
  runHistory,
  payloadText,
  onPayloadChange,
  onSelectNodeById
}) {
  const [activeTab, setActiveTab] = useState("logs");

  const errorCount = validation?.errors?.length || 0;
  const warningCount = validation?.warnings?.length || 0;

  return (
    <section className="console-panel" aria-label="Execution console">
      <div className="console-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "logs"}
          className={`tab-btn ${activeTab === "logs" ? "active" : ""}`}
          onClick={() => setActiveTab("logs")}
        >
          LOGS {runResult ? `[${runResult.logs?.length || 0}]` : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "payload"}
          className={`tab-btn ${activeTab === "payload" ? "active" : ""}`}
          onClick={() => setActiveTab("payload")}
        >
          PAYLOAD
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "validation"}
          className={`tab-btn ${activeTab === "validation" ? "active" : ""}`}
          onClick={() => setActiveTab("validation")}
        >
          VALIDATION {errorCount + warningCount > 0 ? `[${errorCount + warningCount}]` : "[OK]"}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "history"}
          className={`tab-btn ${activeTab === "history" ? "active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          HISTORY [{runHistory.length}]
        </button>

        {runResult && (
          <div className={`run-summary-pill ${runResult.status}`}>
            {runResult.status === "success" ? (
              <CheckCircleIcon size={12} />
            ) : (
              <XIcon size={12} />
            )}
            <span>
              {runResult.status.toUpperCase()} · {runResult.durationMs}ms
            </span>
          </div>
        )}
      </div>

      <div className="console-body">
        {activeTab === "logs" && (
          <>
            {!runResult ? (
              <p className="console-empty">
                // ready — press Run to validate and simulate workflow execution
              </p>
            ) : (
              <div className="log-list">
                {runResult.logs.map((log, idx) => (
                  <div key={idx} className={`log-row level-${log.level}`}>
                    <span className="log-time">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                    <span className={`log-badge ${log.status}`}>{log.status}</span>
                    <span className="log-app">{log.app}</span>
                    <span className="log-msg">{log.message}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === "payload" && (
          <div className="payload-editor">
            <p className="field-hint">
              Simulated trigger JSON used for condition rules (e.g. <code>amount &gt; 100</code>) and <code>{"{{variables}}"}</code>:
            </p>
            <textarea
              aria-label="Test payload JSON"
              className="payload-textarea"
              value={payloadText}
              onChange={(e) => onPayloadChange(e.target.value)}
              spellCheck={false}
            />
          </div>
        )}

        {activeTab === "validation" && (
          <div className="validation-list">
            {errorCount === 0 && warningCount === 0 ? (
              <div className="validation-ok">
                <CheckCircleIcon size={14} />
                <span>[OK] All static graph checks passed.</span>
              </div>
            ) : (
              <>
                {validation.errors.map((err, i) => (
                  <div
                    key={`e-${i}`}
                    className="validation-item error"
                    onClick={() => err.nodeId && onSelectNodeById(err.nodeId)}
                  >
                    <span className="validation-gutter">
                      <XIcon size={13} />
                    </span>
                    <span className="validation-code">ERR</span>
                    <span>{err.message}</span>
                  </div>
                ))}
                {validation.warnings.map((warn, i) => (
                  <div
                    key={`w-${i}`}
                    className="validation-item warning"
                    onClick={() => warn.nodeId && onSelectNodeById(warn.nodeId)}
                  >
                    <span className="validation-gutter">
                      <AlertIcon size={13} />
                    </span>
                    <span className="validation-code">WARN</span>
                    <span>{warn.message}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {activeTab === "history" && (
          <div className="history-list">
            {runHistory.length === 0 ? (
              <p className="console-empty">
                // no runs recorded yet — save workflow then click Run to store execution history
              </p>
            ) : (
              runHistory.map((run) => (
                <div key={run.id} className="history-row">
                  <span className={`log-badge ${run.status}`}>{run.status}</span>
                  <span className="history-time">{new Date(run.createdAt).toLocaleString()}</span>
                  <span className="history-logs">{run.logs?.length || 0} log entries</span>
                  <span className="history-duration">{run.durationMs}ms</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
