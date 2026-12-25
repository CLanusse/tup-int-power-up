import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthLayout from "../components/AuthLayout/AuthLayout";
import { resetPassword } from "../services/authService";

/** Pantalla del link de recuperación: /restablecer?token=... */
function Restablecer() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const result = await resetPassword(token, password);
      setDone(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout title="Restablecer contraseña">
        <p className="form-error" role="alert">
          El link no es válido. Pedí uno nuevo.
        </p>
        <Link className="auth-link" to="/recuperar">
          Pedir un link nuevo
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Restablecer contraseña">
      {done ? (
        <>
          <p className="auth-info" role="status">
            {done}
          </p>
          <Link className="login-btn auth-link-button" to="/acceso">
            Iniciar sesión
          </Link>
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <input
            type="password"
            placeholder="Contraseña nueva"
            aria-label="Contraseña nueva"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <input
            type="password"
            placeholder="Confirmar contraseña"
            aria-label="Confirmar contraseña"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="login-btn" type="submit" disabled={submitting || !password}>
            {submitting ? "Guardando..." : "Guardar contraseña"}
          </button>
          <Link className="auth-link" to="/recuperar">
            Pedir un link nuevo
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}

export default Restablecer;
