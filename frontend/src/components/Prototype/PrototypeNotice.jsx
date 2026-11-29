import { useState } from "react";
import { MOCK_API_ENABLED } from "../../mocks/config";
import { resetDb } from "../../mocks/data/db";
import { ADMIN_ACCOUNT, DEMO_ACCOUNT } from "../../mocks/data/seed";
import { TOKEN_KEY, USER_KEY } from "../../services/api";

/**
 * Aviso del prototipo: la app funciona con una API simulada en el navegador.
 * Muestra las cuentas de prueba y permite volver a los datos iniciales.
 */
function PrototypeNotice() {
  const [restored, setRestored] = useState(false);

  if (!MOCK_API_ENABLED) return null;

  function handleReset() {
    if (!window.confirm("Se borrarán las cuentas y los datos creados. ¿Continuar?")) return;
    resetDb();
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setRestored(true);
  }

  return (
    <aside className="prototype-notice" aria-label="Prototipo con API simulada">
      <strong>Prototipo · API simulada</strong>
      <p>
        No hay servidor: los datos se generan y se guardan en este navegador. Podés registrarte o
        entrar con una cuenta de prueba.
      </p>
      <dl>
        <div>
          <dt>Usuario demo</dt>
          <dd>
            <code>{DEMO_ACCOUNT.email}</code> · <code>{DEMO_ACCOUNT.password}</code>
          </dd>
        </div>
        <div>
          <dt>Administrador</dt>
          <dd>
            <code>{ADMIN_ACCOUNT.email}</code> · <code>{ADMIN_ACCOUNT.password}</code>
          </dd>
        </div>
      </dl>
      <button type="button" className="prototype-reset" onClick={handleReset}>
        Restablecer datos de ejemplo
      </button>
      {restored && <p role="status">Datos restablecidos.</p>}
    </aside>
  );
}

export default PrototypeNotice;
