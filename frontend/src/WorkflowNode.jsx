// --- BLOCK 1: Import React Flow handles, positions, and semantic status icons ---
import { Handle, Position } from "@xyflow/react";
import { CheckCircleIcon, XIcon } from "./components/Icons";


// --- BLOCK 2: Custom WorkflowNode schematic card with non-color type markers ---
function WorkflowNode({ data, selected }) {
  const nodeType = data?.type || "action";
  const execStatus = data?.execStatus || "";
  const hasError = Boolean(data?.hasError);
  const retries = data?.config?.retries;

  const typeLabel =
    nodeType === "condition" ? "IF" : nodeType === "trigger" ? "TRIGGER" : "ACTION";

  return (
    <div
      className={[
        "wf-node",
        nodeType,
        selected ? "is-selected" : "",
        execStatus ? `status-${execStatus}` : "",
        hasError ? "has-error" : ""
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Distinct geometric left-edge marker (works without relying on color alone) */}
      <span className={`wf-type-marker marker-${nodeType}`} aria-hidden="true" />

      {nodeType !== "trigger" && (
        <Handle type="target" position={Position.Left} className="wf-handle" />
      )}

      <div className="wf-node-header">
        <span className={`step-badge ${nodeType}`}>{typeLabel}</span>
        <span className="wf-node-app">{data?.app || "Untitled"}</span>
        {execStatus && (
          <span className={`exec-indicator ${execStatus}`} title={`Status: ${execStatus}`}>
            {execStatus === "success" && <CheckCircleIcon size={12} />}
            {execStatus === "failed" && <XIcon size={12} />}
            {(execStatus === "running" || execStatus === "skipped") && (
              <span className="exec-text">{execStatus.toUpperCase()}</span>
            )}
          </span>
        )}
      </div>

      <p className="wf-node-desc">{data?.description || "Select node to configure"}</p>

      <div className="wf-node-footer">
        {nodeType === "condition" ? (
          <span className="wf-chip">
            IF: {data?.config?.conditionRule || "true"}
          </span>
        ) : data?.config?.target ? (
          <span className="wf-chip">TARGET: {data.config.target}</span>
        ) : (
          <span className="wf-chip">
            RETRIES: {typeof retries === "number" ? retries : 1}
          </span>
        )}
      </div>

      {nodeType === "condition" ? (
        <>
          <Handle
            type="source"
            id="true"
            position={Position.Right}
            style={{ top: "34%" }}
            className="wf-handle handle-true"
          />
          <span className="branch-tag branch-true">T</span>
          <Handle
            type="source"
            id="false"
            position={Position.Right}
            style={{ top: "68%" }}
            className="wf-handle handle-false"
          />
          <span className="branch-tag branch-false">F</span>
        </>
      ) : (
        <Handle type="source" position={Position.Right} className="wf-handle" />
      )}
    </div>
  );
}

export default WorkflowNode;
