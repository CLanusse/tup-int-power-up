import { useEffect, useState } from "react";

export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Devuelve `value` recién cuando dejó de cambiar durante `delay` ms.
 * Los buscadores piden al backend con el valor retrasado: escribir "press" rápido
 * dispara una sola consulta, no cinco.
 */
export function useDebounce(value, delay = SEARCH_DEBOUNCE_MS) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
