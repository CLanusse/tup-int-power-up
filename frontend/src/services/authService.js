import { apiRequest, jsonBody } from "./api";

function post(path, payload) {
  return apiRequest(path, { method: "POST", body: jsonBody(payload) });
}

/** recaptchaToken: token del widget "No soy un robot" (vacío si reCAPTCHA no está configurado). */
export function login(email, password, recaptchaToken) {
  return post("/auth/login", { email, password, recaptchaToken });
}

/** Crea la cuenta sin verificar: la API envía un código de 6 dígitos por correo. */
export function register(nombre, email, password, recaptchaToken) {
  return post("/auth/register", { nombre, email, password, recaptchaToken });
}

/** Confirma el código. Si es correcto devuelve { user, token }. */
export function verifyEmail(email, codigo) {
  return post("/auth/verify-email", { email, codigo });
}

export function resendVerification(email) {
  return post("/auth/resend-verification", { email });
}

export function forgotPassword(email, recaptchaToken) {
  return post("/auth/forgot-password", { email, recaptchaToken });
}

export function resetPassword(token, password) {
  return post("/auth/reset-password", { token, password });
}
