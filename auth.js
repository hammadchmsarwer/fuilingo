const authMessages = {
  en: {
    toggleToSignUp: "New here? Create a free account",
    toggleToSignIn: "Already have an account? Sign in",
    submitSignIn: "Sign in",
    submitSignUp: "Create free account",
    newPassword: "New password",
    needsConfig: "Add your Supabase project URL and publishable anon key to auth-config.js to enable accounts.",
    checkEmail: "Check your inbox and confirm your email before signing in.",
    resetSent: "If an account exists for that email, a password-reset link is on its way.",
    passwordRequired: "Enter your email address first, then choose “Forgot your password?”.",
    sessionExpired: "Your session has ended. Please sign in again.",
    connectionError: "Could not reach the account service. Check your connection and try again.",
    invalidLogin: "That email and password combination was not recognized.",
    unconfirmed: "Please confirm your email using the link we sent before signing in.",
    signupFailed: "We couldn't create your account. Check the details and try again.",
    loginFailed: "We couldn't sign you in. Check your details and try again.",
    resetFailed: "We couldn't send a reset email. Check the address and try again.",
    logoutFailed: "You were signed out on this device, but the service could not revoke the session."
  },
  ca: {
    toggleToSignUp: "Ets nou aquí? Crea un compte gratuït",
    toggleToSignIn: "Ja tens un compte? Inicia la sessió",
    submitSignIn: "Inicia la sessió",
    submitSignUp: "Crea un compte gratuït",
    newPassword: "Contrasenya nova",
    needsConfig: "Afegeix l'URL del projecte Supabase i la clau pública a auth-config.js per activar els comptes.",
    checkEmail: "Mira la safata d'entrada i confirma el correu abans d'iniciar la sessió.",
    resetSent: "Si existeix un compte amb aquest correu, rebràs un enllaç per restablir la contrasenya.",
    passwordRequired: "Escriu primer el correu electrònic i després tria «He oblidat la contrasenya».",
    sessionExpired: "La sessió ha caducat. Torna a iniciar-la.",
    connectionError: "No s'ha pogut connectar al servei de comptes. Comprova la connexió i torna-ho a provar.",
    invalidLogin: "No s'ha reconegut aquesta combinació de correu i contrasenya.",
    unconfirmed: "Confirma el correu amb l'enllaç que t'hem enviat abans d'iniciar la sessió.",
    signupFailed: "No s'ha pogut crear el compte. Revisa les dades i torna-ho a provar.",
    loginFailed: "No s'ha pogut iniciar la sessió. Revisa les dades i torna-ho a provar.",
    resetFailed: "No s'ha pogut enviar el correu de restabliment. Revisa l'adreça i torna-ho a provar.",
    logoutFailed: "S'ha tancat la sessió en aquest dispositiu, però el servei no l'ha pogut revocar."
  },
  es: {
    toggleToSignUp: "¿Eres nuevo? Crea una cuenta gratis",
    toggleToSignIn: "¿Ya tienes una cuenta? Inicia sesión",
    submitSignIn: "Iniciar sesión",
    submitSignUp: "Crear cuenta gratis",
    newPassword: "Contraseña nueva",
    needsConfig: "Añade la URL del proyecto Supabase y la clave pública a auth-config.js para activar las cuentas.",
    checkEmail: "Revisa tu bandeja de entrada y confirma el correo antes de iniciar sesión.",
    resetSent: "Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.",
    passwordRequired: "Escribe primero tu correo electrónico y luego elige «He olvidado mi contraseña».",
    sessionExpired: "La sesión ha caducado. Vuelve a iniciar sesión.",
    connectionError: "No se pudo conectar al servicio de cuentas. Comprueba la conexión e inténtalo de nuevo.",
    invalidLogin: "No se ha reconocido esa combinación de correo y contraseña.",
    unconfirmed: "Confirma el correo con el enlace que te enviamos antes de iniciar sesión.",
    signupFailed: "No se pudo crear la cuenta. Revisa los datos e inténtalo de nuevo.",
    loginFailed: "No se pudo iniciar sesión. Revisa los datos e inténtalo de nuevo.",
    resetFailed: "No se pudo enviar el correo de restablecimiento. Revisa la dirección e inténtalo de nuevo.",
    logoutFailed: "Se cerró la sesión en este dispositivo, pero el servicio no pudo revocarla."
  }
};

const authForm = document.getElementById("auth-form");
const authStatus = document.getElementById("auth-status");
const authModeToggle = document.getElementById("auth-mode-toggle");
const authSubmit = document.getElementById("auth-submit");
const authReset = document.getElementById("auth-reset");
const appShell = document.getElementById("app-shell");
const authGate = document.getElementById("auth-gate");
const sessionStorageKey = "winterwing-auth-session";
let signingUp = false;
let recoveryMode = false;
let refreshTimer;

function currentAuthMessages() {
  return authMessages[document.documentElement.lang] || authMessages.en;
}

function setAuthStatus(message, kind = "") {
  authStatus.textContent = message;
  authStatus.dataset.kind = kind;
}

function updateAuthMode() {
  const messages = currentAuthMessages();
  authModeToggle.hidden = recoveryMode;
  authModeToggle.textContent = signingUp ? messages.toggleToSignIn : messages.toggleToSignUp;
  authSubmit.textContent = recoveryMode ? messages.newPassword : signingUp ? messages.submitSignUp : messages.submitSignIn;
  document.getElementById("auth-password").autocomplete = signingUp || recoveryMode ? "new-password" : "current-password";
  document.getElementById("auth-email").parentElement.querySelector("#auth-email-label").hidden = recoveryMode;
  document.getElementById("auth-email").hidden = recoveryMode;
  authReset.hidden = signingUp || recoveryMode;
}

function authConfig() {
  const config = window.WINTERWING_AUTH_CONFIG || {};
  const supabaseUrl = String(config.supabaseUrl || "").replace(/\/+$/, "");
  const publishableKey = String(config.publishableKey || "");
  const isPlaceholder = !supabaseUrl || !publishableKey || supabaseUrl.includes("YOUR_") || publishableKey.includes("YOUR_");
  if (isPlaceholder) {
    setAuthStatus(currentAuthMessages().needsConfig, "error");
    return null;
  }
  try {
    const url = new URL(supabaseUrl);
    if (!["https:", "http:"].includes(url.protocol)) throw new Error("Unsupported protocol");
  } catch {
    setAuthStatus(currentAuthMessages().needsConfig, "error");
    return null;
  }
  return { supabaseUrl, publishableKey };
}

async function authRequest(path, { method = "POST", body, accessToken } = {}) {
  const config = authConfig();
  if (!config) throw new Error("CONFIGURATION_REQUIRED");
  let response;
  try {
    response = await fetch(`${config.supabaseUrl}${path}`, {
      method,
      headers: {
        apikey: config.publishableKey,
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  } catch {
    throw new Error("NETWORK_ERROR");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.msg || data.message || data.error_description || data.error || "";
    throw new Error(String(message).toLowerCase() || `HTTP_${response.status}`);
  }
  return data;
}

function persistSession(session) {
  const saved = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at || Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600)
  };
  localStorage.setItem(sessionStorageKey, JSON.stringify(saved));
  return saved;
}

function clearSession() {
  localStorage.removeItem(sessionStorageKey);
  clearInterval(refreshTimer);
  refreshTimer = undefined;
}

function readSession() {
  try { return JSON.parse(localStorage.getItem(sessionStorageKey) || "null"); }
  catch { clearSession(); return null; }
}

async function refreshSession(session) {
  const data = await authRequest("/auth/v1/token?grant_type=refresh_token", {
    body: { refresh_token: session.refresh_token }
  });
  return persistSession(data);
}

function showAuthenticatedApp(user) {
  authGate.hidden = true;
  appShell.hidden = false;
  document.getElementById("account-email").textContent = user.email || "";
  window.dispatchEvent(new CustomEvent("winterwing:authenticated", { detail: user }));
  clearInterval(refreshTimer);
  refreshTimer = setInterval(() => verifySession().catch(() => requireSignIn()), 60_000);
}

function requireSignIn(message = "") {
  clearSession();
  appShell.hidden = true;
  authGate.hidden = false;
  document.getElementById("account-email").textContent = "";
  window.dispatchEvent(new Event("winterwing:unauthenticated"));
  if (message) setAuthStatus(message, "error");
}

async function verifySession() {
  let session = readSession();
  if (!session) return;
  if (!session.access_token || !session.refresh_token) {
    clearSession();
    return;
  }
  if (session.expires_at <= Math.floor(Date.now() / 1000) + 60) {
    session = await refreshSession(session);
  }
  const user = await authRequest("/auth/v1/user", { method: "GET", accessToken: session.access_token });
  showAuthenticatedApp(user);
}

function processEmailCallback() {
  if (!window.location.hash) return false;
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (params.get("error")) {
    const description = params.get("error_description");
    history.replaceState(null, "", `${location.pathname}${location.search}`);
    setAuthStatus(description || currentAuthMessages().unconfirmed, "error");
    return true;
  }
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (!accessToken || !refreshToken) return false;
  recoveryMode = params.get("type") === "recovery";
  persistSession({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: params.get("expires_in")
  });
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  if (recoveryMode) {
    document.getElementById("auth-password-label").textContent = currentAuthMessages().newPassword;
    document.getElementById("auth-password").value = "";
    updateAuthMode();
    setAuthStatus("Choose a new password to continue.", "success");
  }
  return true;
}

function friendlyAuthError(error, fallback) {
  const messages = currentAuthMessages();
  const detail = error.message.toLowerCase();
  if (error.message === "CONFIGURATION_REQUIRED") return messages.needsConfig;
  if (error.message === "NETWORK_ERROR") return messages.connectionError;
  if (detail.includes("invalid login credentials")) return messages.invalidLogin;
  if (detail.includes("email not confirmed")) return messages.unconfirmed;
  return fallback;
}

authModeToggle.addEventListener("click", () => {
  signingUp = !signingUp;
  updateAuthMode();
  setAuthStatus("");
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = authForm.elements.email.value.trim();
  const password = authForm.elements.password.value;
  authSubmit.disabled = true;
  try {
    if (recoveryMode) {
      const session = readSession();
      await authRequest("/auth/v1/user", { method: "PUT", body: { password }, accessToken: session?.access_token });
      recoveryMode = false;
      document.getElementById("auth-email-label").hidden = false;
      document.getElementById("auth-email").hidden = false;
      document.getElementById("auth-password-label").textContent = document.documentElement.lang === "ca" ? "Contrasenya" : document.documentElement.lang === "es" ? "Contraseña" : "Password";
      updateAuthMode();
      await verifySession();
    } else if (signingUp) {
      const redirectTo = encodeURIComponent(`${location.origin}${location.pathname}`);
      const data = await authRequest(`/auth/v1/signup?redirect_to=${redirectTo}`, { body: { email, password } });
      if (data.access_token && data.refresh_token) {
        persistSession(data);
        await verifySession();
      } else {
        setAuthStatus(currentAuthMessages().checkEmail, "success");
      }
    } else {
      const data = await authRequest("/auth/v1/token?grant_type=password", { body: { email, password } });
      persistSession(data);
      await verifySession();
    }
  } catch (error) {
    const fallback = signingUp ? currentAuthMessages().signupFailed : currentAuthMessages().loginFailed;
    setAuthStatus(friendlyAuthError(error, fallback), "error");
  } finally {
    authSubmit.disabled = false;
  }
});

authReset.addEventListener("click", async () => {
  const email = authForm.elements.email.value.trim();
  if (!email) {
    setAuthStatus(currentAuthMessages().passwordRequired, "error");
    authForm.elements.email.focus();
    return;
  }
  authReset.disabled = true;
  try {
    const redirectTo = encodeURIComponent(`${location.origin}${location.pathname}`);
    await authRequest(`/auth/v1/recover?redirect_to=${redirectTo}`, { body: { email } });
    setAuthStatus(currentAuthMessages().resetSent, "success");
  } catch (error) {
    setAuthStatus(friendlyAuthError(error, currentAuthMessages().resetFailed), "error");
  } finally {
    authReset.disabled = false;
  }
});

document.getElementById("sign-out").addEventListener("click", async () => {
  const session = readSession();
  let errorMessage = "";
  if (session?.access_token) {
    try { await authRequest("/auth/v1/logout", { accessToken: session.access_token }); }
    catch { errorMessage = currentAuthMessages().logoutFailed; }
  }
  requireSignIn(errorMessage);
});

document.getElementById("auth-language").addEventListener("change", (event) => {
  document.getElementById("site-language").value = event.target.value;
  document.getElementById("site-language").dispatchEvent(new Event("change"));
});

window.addEventListener("winterwing:locale-change", updateAuthMode);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && readSession()) verifySession().catch(() => requireSignIn(currentAuthMessages().sessionExpired));
});

updateAuthMode();
if (authConfig()) {
  processEmailCallback();
  verifySession().catch(() => requireSignIn());
}
