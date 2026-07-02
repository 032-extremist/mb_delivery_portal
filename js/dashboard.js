// ── Auth guard ─────────────────────────────────────────────────────
if (!Storage.getToken()) {
  window.location.href = "index.html";
}

const partner = Storage.getPartner();
document.getElementById("partner-name").textContent = partner
  ? `${partner.full_name} · ${partner.vehicle_type}`
  : "";

document.getElementById("logout-btn").addEventListener("click", () => {
  Storage.clear();
  window.location.href = "index.html";
});

// ── State ──────────────────────────────────────────────────────────
let activeTab = "active";
let pendingDeliverOrderId = null;

const STATUS_LABELS = {
  assigned:         "Assigned",
  packed:           "Packed",
  out_for_delivery: "Out for Delivery",
  delivered:        "Delivered",
  cancelled:        "Cancelled",
};

// ── Toast ──────────────────────────────────────────────────────────
function showToast(message, kind = "") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = `toast visible ${kind}`;
  setTimeout(() => toast.classList.remove("visible"), 2800);
}

// ── Tabs ───────────────────────────────────────────────────────────
document.querySelectorAll(".tab").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeTab = btn.dataset.tab;
    loadOrders();
  });
});

// ── Render ─────────────────────────────────────────────────────────
function renderOrders(orders) {
  const list = document.getElementById("order-list");

  if (!orders.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="stamp">${activeTab === "active" ? "Manifest Clear" : "No History Yet"}</div>
        <p>${activeTab === "active"
          ? "No orders assigned to you right now. Check back soon."
          : "Completed deliveries will appear here."
        }</p>
      </div>`;
    return;
  }

  list.innerHTML = orders.map(orderCardHtml).join("");

  orders.forEach(order => {
    const el = id => document.querySelector(`[data-action="${id}"][data-id="${order.id}"]`);
    const packBtn    = el("pack");
    const outBtn     = el("out");
    const deliverBtn = el("deliver");
    const cancelBtn  = el("cancel");

    if (packBtn)    packBtn.addEventListener("click",    () => handleStatusChange(order.id, "packed"));
    if (outBtn)     outBtn.addEventListener("click",     () => handleStatusChange(order.id, "out_for_delivery"));
    if (deliverBtn) deliverBtn.addEventListener("click", () => openOtpModal(order.id));
    if (cancelBtn)  cancelBtn.addEventListener("click",  () => handleCancel(order.id));
  });
}

function orderCardHtml(order) {
  const itemsHtml = (order.items || []).map(item =>
    `<div><span>${item.product_name || item.name} ×${item.quantity}</span>
         <span>KSh ${Number(item.price).toFixed(2)}</span></div>`
  ).join("");

  const dropInfo = order.drop_station
    ? `<div class="meta-row"><span>Drop Station</span>${order.drop_station}</div>`
    : "";

  return `
    <div class="order-card">
      <div class="card-head">
        <div class="order-id">Order <strong>#${String(order.id).padStart(5, "0")}</strong></div>
        <span class="badge badge-${order.status}">${STATUS_LABELS[order.status] || order.status}</span>
      </div>
      <div class="card-body">
        <div class="meta-row"><span>Customer</span>${order.customer_name || "—"}</div>
        <div class="meta-row"><span>Phone</span>${order.customer_phone || "—"}</div>
        <div class="meta-row"><span>Address</span>${order.address || "—"}</div>
        ${dropInfo}
        ${itemsHtml ? `<div class="items">${itemsHtml}</div>` : ""}
      </div>
      <div class="actions">${actionButtonsHtml(order)}</div>
    </div>`;
}

function actionButtonsHtml(order) {
  if (order.status === "assigned") return `
    <button class="btn btn-accent" data-action="pack" data-id="${order.id}">Mark Packed</button>
    <button class="btn btn-danger-ghost" data-action="cancel" data-id="${order.id}">Cancel</button>`;

  if (order.status === "packed") return `
    <button class="btn btn-accent" data-action="out" data-id="${order.id}">Mark Out for Delivery</button>
    <button class="btn btn-danger-ghost" data-action="cancel" data-id="${order.id}">Cancel</button>`;

  if (order.status === "out_for_delivery") return `
    <button class="btn btn-accent" data-action="deliver" data-id="${order.id}">Mark Delivered</button>`;

  return "";
}

// ── Actions ────────────────────────────────────────────────────────
async function loadOrders() {
  try {
    const orders = activeTab === "active"
      ? await Api.getActiveOrders()
      : await Api.getCompletedOrders();
    renderOrders(orders);
  } catch (err) {
    showToast(err.message, "danger");
  }
}

async function handleStatusChange(orderId, status) {
  try {
    await Api.updateStatus(orderId, status);
    showToast(`Order #${orderId} → ${STATUS_LABELS[status]}`, "success");
    loadOrders();
  } catch (err) {
    showToast(err.message, "danger");
  }
}

async function handleCancel(orderId) {
  if (!confirm(`Cancel order #${orderId}? This cannot be undone.`)) return;
  try {
    await Api.cancelOrder(orderId, "Cancelled by delivery partner");
    showToast(`Order #${orderId} cancelled`);
    loadOrders();
  } catch (err) {
    showToast(err.message, "danger");
  }
}

// ── OTP Modal ──────────────────────────────────────────────────────
const otpOverlay = document.getElementById("otp-overlay");
const otpInputs  = Array.from(document.querySelectorAll("#otp-inputs input"));
const otpError   = document.getElementById("otp-error");

function openOtpModal(orderId) {
  pendingDeliverOrderId = orderId;
  otpInputs.forEach(input => (input.value = ""));
  otpError.classList.remove("visible");
  otpOverlay.classList.add("visible");
  otpInputs[0].focus();
}

function closeOtpModal() {
  otpOverlay.classList.remove("visible");
  pendingDeliverOrderId = null;
}

otpInputs.forEach((input, index) => {
  input.addEventListener("input", () => {
    input.value = input.value.replace(/[^0-9]/g, "").slice(0, 1);
    if (input.value && index < otpInputs.length - 1) otpInputs[index + 1].focus();
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Backspace" && !input.value && index > 0) otpInputs[index - 1].focus();
  });
});

document.getElementById("otp-cancel").addEventListener("click", closeOtpModal);

document.getElementById("otp-confirm").addEventListener("click", async () => {
  const otp = otpInputs.map(i => i.value).join("");
  if (otp.length !== 6) {
    otpError.textContent = "Please enter all 6 digits.";
    otpError.classList.add("visible");
    return;
  }
  try {
    await Api.deliver(pendingDeliverOrderId, otp);
    showToast(`Order #${pendingDeliverOrderId} delivered ✓`, "success");
    closeOtpModal();
    loadOrders();
  } catch (err) {
    otpError.textContent = err.message;
    otpError.classList.add("visible");
  }
});

// Close modal on backdrop click
otpOverlay.addEventListener("click", e => { if (e.target === otpOverlay) closeOtpModal(); });

// ── Init ───────────────────────────────────────────────────────────
loadOrders();
// Refresh active orders every 60 seconds so partner sees new assignments
setInterval(() => { if (activeTab === "active") loadOrders(); }, 60_000);
