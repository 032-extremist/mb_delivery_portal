/* Delivery portal API wrapper — shared by login.js and dashboard.js.
   Change API_BASE_URL to match wherever your Flask delivery backend is running. */

const localHosts = ["localhost", "127.0.0.1"];
const localApiBase = "http://localhost:5050/api/delivery";
const productionApiBase = "/api/delivery";
const configuredApiBase = window.DELIVERY_API_BASE_URL || "";
const isLocal = localHosts.includes(window.location.hostname);
const API_BASE_URL = configuredApiBase || (isLocal ? localApiBase : productionApiBase);

const Storage = {
  setSession(token, partner) {
    sessionStorage.setItem("mb_delivery_token", token);
    sessionStorage.setItem("mb_delivery_partner", JSON.stringify(partner));
  },
  getToken()   { return sessionStorage.getItem("mb_delivery_token"); },
  getPartner() {
    const raw = sessionStorage.getItem("mb_delivery_partner");
    return raw ? JSON.parse(raw) : null;
  },
  clear() {
    sessionStorage.removeItem("mb_delivery_token");
    sessionStorage.removeItem("mb_delivery_partner");
  },
};

async function apiRequest(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = Storage.getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    // Token expired or invalid — send back to login
    Storage.clear();
    window.location.href = "index.html";
    return;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Something went wrong. Please try again.");
  }
  return data;
}

const Api = {
  login: (email, password) =>
    apiRequest("/login", { method: "POST", body: { email, password } }),

  getActiveOrders:    () => apiRequest("/orders/active"),
  getCompletedOrders: () => apiRequest("/orders/completed"),

  updateStatus: (orderId, status) =>
    apiRequest(`/orders/${orderId}/status`, { method: "PATCH", body: { status } }),

  deliver: (orderId, otp) =>
    apiRequest(`/orders/${orderId}/deliver`, { method: "POST", body: { otp } }),

  cancelOrder: (orderId, reason) =>
    apiRequest(`/orders/${orderId}/cancel`, { method: "POST", body: { reason } }),
};
