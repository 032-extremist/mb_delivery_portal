// If already logged in, skip straight to the dashboard.
if (Storage.getToken()) {
  window.location.href = "dashboard.html";
}

const form     = document.getElementById("login-form") || document.body;
const errorEl  = document.getElementById("login-error");
const loginBtn = document.getElementById("login-btn");

// Support both a <form> and plain button click
function handleLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  doLogin();
}

form.addEventListener("submit", handleLogin);
if (loginBtn) loginBtn.addEventListener("click", handleLogin);

// Also submit on Enter key in either input
document.getElementById("email").addEventListener("keydown", e => { if (e.key === "Enter") doLogin(); });
document.getElementById("password").addEventListener("keydown", e => { if (e.key === "Enter") doLogin(); });

async function doLogin() {
  if (errorEl) { errorEl.textContent = ""; errorEl.classList.remove("visible"); }

  const email    = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    if (errorEl) { errorEl.textContent = "Please enter your email and password."; errorEl.classList.add("visible"); }
    return;
  }

  if (loginBtn) { loginBtn.disabled = true; loginBtn.textContent = "Logging in…"; }

  try {
    const { token, partner } = await Api.login(email, password);
    Storage.setSession(token, partner);
    window.location.href = "dashboard.html";
  } catch (err) {
    if (errorEl) { errorEl.textContent = err.message; errorEl.classList.add("visible"); }
    if (loginBtn) { loginBtn.disabled = false; loginBtn.textContent = "Log In"; }
  }
}
