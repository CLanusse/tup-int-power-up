import { useCallback, useState } from "react";
import { recaptchaEnabled } from "../utils/recaptcha";

export const RECAPTCHA_MISSING = "Confirmá que no sos un robot";

/**
 * Estado del captcha de un formulario: el token, un `key` para volver a montar el
 * widget (cada token sirve una sola vez) y si falta resolverlo.
 */
export function useRecaptcha() {
  const [token, setToken] = useState("");
  const [widgetKey, setWidgetKey] = useState(0);

  const reset = useCallback(() => {
    setToken("");
    setWidgetKey((key) => key + 1);
  }, []);

  return {
    token,
    onChange: setToken,
    widgetKey,
    reset,
    missing: recaptchaEnabled && !token,
  };
}
