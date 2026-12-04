// 1. An Object { } groups details for a single step
const triggerStep = {
  id: 1,
  type: "trigger",
  app: "Website",
  description: "New customer registers"
};

// Grab single values using a dot (.)
console.log("Trigger App:", triggerStep.app);
console.log("Trigger Description:", triggerStep.description);

// 2. An Array [ ] holds multiple step Objects in order
const workflowSteps = [
  triggerStep,
  {
    id: 2,
    type: "action",
    app: "Gmail",
    description: "Send welcome email"
  },
  {
    id: 3,
    type: "action",
    app: "Database",
    description: "Save customer details"
  }
];

// 3. Access items by position (starting at 0)
console.log("Total steps:", workflowSteps.length);
console.log("First step:", workflowSteps[0]);
console.log("Second step's app:", workflowSteps[1].app);