// --- BLOCK 1: Curated industry-ready starter workflow templates ---
export const WORKFLOW_TEMPLATES = [
  {
    id: "tpl-saas-onboarding",
    title: "SaaS Customer Onboarding",
    category: "Growth",
    prompt:
      "When a new customer registers on my website, save their details in the Database, send a welcome email via Gmail, and notify the team on Slack.",
    samplePayload: {
      customerName: "Alex Rivera",
      customerEmail: "alex@acme.io",
      plan: "pro",
      amount: 149
    },
    nodes: [
      {
        id: "1",
        type: "workflow",
        position: { x: 60, y: 140 },
        data: {
          type: "trigger",
          app: "Website",
          description: "New user registers ({{customerEmail}})",
          config: { target: "/webhooks/signup", retries: 0 }
        }
      },
      {
        id: "2",
        type: "workflow",
        position: { x: 350, y: 140 },
        data: {
          type: "action",
          app: "Database",
          description: "Save customer profile & {{plan}} plan",
          config: { target: "customers_table", retries: 2 }
        }
      },
      {
        id: "3",
        type: "workflow",
        position: { x: 640, y: 60 },
        data: {
          type: "action",
          app: "Gmail",
          description: "Send personalized welcome email to {{customerEmail}}",
          config: { target: "{{customerEmail}}", retries: 1 }
        }
      },
      {
        id: "4",
        type: "workflow",
        position: { x: 640, y: 230 },
        data: {
          type: "action",
          app: "Slack",
          description: "Post signup alert for {{customerName}} in #growth",
          config: { target: "#growth", retries: 1 }
        }
      }
    ],
    edges: [
      { id: "e-1-2", source: "1", target: "2", animated: true },
      { id: "e-2-3", source: "2", target: "3", animated: true },
      { id: "e-2-4", source: "2", target: "4", animated: true }
    ]
  },
  {
    id: "tpl-stripe-vip",
    title: "Stripe High-Value Order Router",
    category: "E-Commerce",
    prompt:
      "When a Stripe payment succeeds, check if the amount is greater than 100. If yes, notify #vip-sales on Slack and send a VIP gift email; otherwise log the standard order in Google Sheets.",
    samplePayload: {
      customerEmail: "maya@startup.dev",
      amount: 249,
      currency: "USD"
    },
    nodes: [
      {
        id: "1",
        type: "workflow",
        position: { x: 60, y: 150 },
        data: {
          type: "trigger",
          app: "Stripe",
          description: "Payment succeeded for ${{amount}} {{currency}}",
          config: { target: "charge.succeeded", retries: 0 }
        }
      },
      {
        id: "2",
        type: "workflow",
        position: { x: 350, y: 150 },
        data: {
          type: "condition",
          app: "Filter",
          description: "Is order amount > 100?",
          config: { conditionRule: "amount > 100", retries: 0 }
        }
      },
      {
        id: "3",
        type: "workflow",
        position: { x: 650, y: 55 },
        data: {
          type: "action",
          app: "Slack",
          description: "Alert #vip-sales for ${{amount}} VIP order",
          config: { target: "#vip-sales", retries: 2, simulateTransientError: true }
        }
      },
      {
        id: "4",
        type: "workflow",
        position: { x: 650, y: 245 },
        data: {
          type: "action",
          app: "Google Sheets",
          description: "Log standard order (${{amount}}) to Sales Ledger",
          config: { target: "Sales_Ledger_2026", retries: 1 }
        }
      }
    ],
    edges: [
      { id: "e-1-2", source: "1", target: "2", animated: true },
      { id: "e-2-3", source: "2", target: "3", sourceHandle: "true", label: "True", animated: true, data: { branch: "true" } },
      { id: "e-2-4", source: "2", target: "4", sourceHandle: "false", label: "False", animated: true, data: { branch: "false" } }
    ]
  },
  {
    id: "tpl-support-triage",
    title: "AI Support Ticket Triage",
    category: "Operations",
    prompt:
      "When a support form is submitted on Website, check if the priority is urgent. If yes, page the on-call engineer on Slack; otherwise create a ticket in Notion and send an auto-reply.",
    samplePayload: {
      ticketId: "SUP-482",
      customerEmail: "ops@client.co",
      priority: "urgent"
    },
    nodes: [
      {
        id: "1",
        type: "workflow",
        position: { x: 60, y: 150 },
        data: {
          type: "trigger",
          app: "Website",
          description: "Support ticket {{ticketId}} submitted",
          config: { target: "/forms/support", retries: 0 }
        }
      },
      {
        id: "2",
        type: "workflow",
        position: { x: 350, y: 150 },
        data: {
          type: "condition",
          app: "Filter",
          description: "Check if priority === \"urgent\"",
          config: { conditionRule: "priority === \"urgent\"", retries: 0 }
        }
      },
      {
        id: "3",
        type: "workflow",
        position: { x: 650, y: 55 },
        data: {
          type: "action",
          app: "Slack",
          description: "Page #on-call-alerts for {{ticketId}}",
          config: { target: "#on-call-alerts", retries: 2 }
        }
      },
      {
        id: "4",
        type: "workflow",
        position: { x: 650, y: 245 },
        data: {
          type: "action",
          app: "Notion",
          description: "Create standard queue task for {{ticketId}}",
          config: { target: "Support_Backlog", retries: 1 }
        }
      }
    ],
    edges: [
      { id: "e-1-2", source: "1", target: "2", animated: true },
      { id: "e-2-3", source: "2", target: "3", sourceHandle: "true", label: "True", animated: true, data: { branch: "true" } },
      { id: "e-2-4", source: "2", target: "4", sourceHandle: "false", label: "False", animated: true, data: { branch: "false" } }
    ]
  }
];
