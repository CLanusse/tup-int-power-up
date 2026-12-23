import { useEffect, useRef } from "react";
import { RECAPTCHA_SITE_KEY as SITE_KEY } from "../../utils/recaptcha";

const SCRIPT_URL =
  "https://www.google.com/recaptcha/api.js?onload=powerupRecaptchaLoaded&render=explicit&hl=es";

let scriptPromise;

function loadRecaptcha() {
  if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha);

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      window.powerupRecaptchaLoaded = () => resolve(window.grecaptcha);
      const script = document.createElement("script");
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        scriptPromise = undefined;
        reject(new Error("No se pudo cargar reCAPTCHA"));
      };
      document.head.appendChild(script);
    });
  }

  return scriptPromise;
}

/**
 * Casilla "No soy un robot" de Google reCAPTCHA v2.
 * Llama a onChange con el token al resolverla y con "" cuando vence.
 * El token sirve una sola vez: después de cada envío el formulario vuelve a montar
 * el widget cambiando su `key`.
 */
function Recaptcha({ onChange }) {
  const container = useRef(null);

  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let active = true;

    loadRecaptcha()
      .then((grecaptcha) => {
        if (!active || !container.current) return;
        grecaptcha.render(container.current, {
          sitekey: SITE_KEY,
          theme: "dark",
          callback: (token) => onChange(token),
          "expired-callback": () => onChange(""),
          "error-callback": () => onChange(""),
        });
      })
      .catch(() => onChange(""));

    return () => {
      active = false;
    };
  }, [onChange]);

  if (!SITE_KEY) return null;
  return <div className="recaptcha" ref={container} data-testid="recaptcha" />;
}

export default Recaptcha;
