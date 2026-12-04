// --- BLOCK 1: Sample workflow steps ---
const workflowSteps = [
  { id: 1, type: "trigger", app: "Website", description: "New customer registers" },
  { id: 2, type: "action", app: "Gmail", description: "Send welcome email" },
  { id: 3, type: "action", app: "Database", description: "Save customer details" },
  { id: 4, type: "action", app: "Slack", description: "Notify team on Slack" }
];


// --- BLOCK 2: Visit and log every step in order (.forEach) ---
console.log("--- SIMULATING WORKFLOW EXECUTION ---");

workflowSteps.forEach((step, index) => {
  console.log(`Step ${index + 1} [${step.app}]: ${step.description}`);
});


// --- BLOCK 3: Transform steps into visual flowchart nodes (.map) ---
const visualNodes = workflowSteps.map((step, index) => {
  return {
    nodeId: `node-${step.id}`,
    label: `${step.app}: ${step.description}`,
    positionX: index * 250,
    positionY: 100
  };
});

console.log("\n--- VISUAL NODES FOR FLOWCHART ---");
console.log(visualNodes);