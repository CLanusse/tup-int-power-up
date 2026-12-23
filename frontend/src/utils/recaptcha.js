/** Clave pública de reCAPTCHA v2. Sin clave el widget no se muestra (desarrollo y tests). */
export const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY;

export const recaptchaEnabled = Boolean(RECAPTCHA_SITE_KEY);
