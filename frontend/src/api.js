// --- BLOCK 1: Base API URL and auth token storage helpers ---
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const TOKEN_KEY = "awre_auth_token";
const USER_KEY = "awre_auth_user";

export function getSavedAuth() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const userRaw = localStorage.getItem(USER_KEY);
    return {
      token: token || "",
      user: userRaw ? JSON.parse(userRaw) : null
    };
  } catch {
    return { token: "", user: null };
  }
}

export function saveAuth(token, user) {
  if (token && user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}


// --- BLOCK 2: Unified fetch wrapper with JSON parsing & error handling ---
async function request(path, options = {}) {
  const { token } = getSavedAuth();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}


// --- BLOCK 3: API methods for AI, validation, execution, CRUD, and auth ---
export const api = {
  health: () => request("/api/health"),
  templates: () => request("/api/templates"),
  generateWorkflow: (prompt) =>
    request("/api/workflow", {
      method: "POST",
      body: JSON.stringify({ prompt })
    }),
  improveWorkflow: (workflow) =>
    request("/api/workflows/improve", {
      method: "POST",
      body: JSON.stringify(workflow)
    }),
  validateWorkflow: (nodes, edges) =>
    request("/api/workflows/validate", {
      method: "POST",
      body: JSON.stringify({ nodes, edges })
    }),
  executeWorkflow: (payload) =>
    request("/api/workflows/execute", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  listWorkflows: () => request("/api/workflows"),
  saveWorkflow: (workflow) =>
    request("/api/workflows", {
      method: "POST",
      body: JSON.stringify(workflow)
    }),
  updateWorkflow: (id, updates) =>
    request(`/api/workflows/${id}`, {
      method: "PUT",
      body: JSON.stringify(updates)
    }),
  deleteWorkflow: (id) =>
    request(`/api/workflows/${id}`, {
      method: "DELETE"
    }),
  listRuns: (id) => request(`/api/workflows/${id}/runs`),
  register: (payload) =>
    request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  login: (payload) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload)
    })
};
