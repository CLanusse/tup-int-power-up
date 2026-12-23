import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "../components/AuthLayout/AuthLayout";
import { useAuth } from "../context/useAuth";
import { resendVerification } from "../services/authService";

const RESEND_SECONDS = 60;

/**
 * Verificación del correo con el código de 6 dígitos.
 * Se llega después del registro (el código ya se envió) o desde un login de una cuenta
 * sin verificar (hay que pedir el código).
 */
function Verificar() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { verifyEmail, isAuthenticated } = useAuth();
  const fromRegister = params.get("motivo") === "registro";
  const [email, setEmail] = useState(params.get("email") || "");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState(
    fromRegister ? "Te enviamos un código de 6 dígitos. Revisá tu correo." : "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(fromRegister ? RESEND_SECONDS : 0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  if (isAuthenticated) {
    return <Navigate to={location.state?.from?.pathname || "/"} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await verifyEmail(email.trim(), codigo.trim());
      navigate(location.state?.from?.pathname || "/", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError("");
    setInfo("");

    try {
      await resendVerification(email.trim());
      setInfo("Si la cuenta existe y no está verificada, te enviamos un código nuevo.");
      setCooldown(RESEND_SECONDS);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <AuthLayout title="Verificá tu cuenta">
      <p className="auth-intro">
        {fromRegister
          ? "Ingresá el código que enviamos a tu correo para activar la cuenta."
          : "Tu cuenta todavía no está verificada. Pedí un código e ingresalo para continuar."}
      </p>

      <form onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Correo electrónico"
          aria-label="Correo electrónico"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <input
          className="code-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          aria-label="Código de verificación"
          value={codigo}
          onChange={(event) => setCodigo(event.target.value.replace(/\D/g, ""))}
        />

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className="auth-info" role="status">
            {info}
          </p>
        )}

        <button
          className="login-btn"
          type="submit"
          disabled={submitting || codigo.length !== 6 || !email}
        >
          {submitting ? "Verificando..." : "Verificar"}
        </button>

        <div className="auth-actions">
          <button
            type="button"
            className="link-button"
            onClick={handleResend}
            disabled={cooldown > 0 || !email}
          >
            {cooldown > 0
              ? `Reenviar código en ${cooldown} s`
              : fromRegister
                ? "Reenviar código"
                : "Enviarme un código"}
          </button>
          <Link className="auth-link" to="/acceso">
            Volver al inicio de sesión
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

export default Verificar;
