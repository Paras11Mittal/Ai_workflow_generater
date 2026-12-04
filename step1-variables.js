// 1. Fixed details about our workflow (these won't be reassigned)
const workflowName = "New Customer Onboarding";
const userPrompt = "When a new customer registers, send a welcome email and save their details.";
const triggerType = "Website signup"

// 2. Details that can change as we build or edit the workflow
let stepCount = 3;
let isValid = false;

// 3. Print everything to the terminal so we can see it
console.log("Workflow Name:", workflowName);
console.log("User Prompt:", userPrompt);
console.log("Total Steps:", stepCount);
console.log("Is Workflow Valid?", isValid);
console.log("Update is valid")

// 4. Update a 'let' variable
stepCount = 4;
console.log("Updated Total Steps:", stepCount);