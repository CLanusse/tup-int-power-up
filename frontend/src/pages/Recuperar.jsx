import { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../components/AuthLayout/AuthLayout";
import Recaptcha from "../components/Recaptcha/Recaptcha";
import { RECAPTCHA_MISSING, useRecaptcha } from "../hooks/useRecaptcha";
import { forgotPassword } from "../services/authService";

/** "Olvidé mi contraseña": pide el email y la API envía un link para restablecerla. */
function Recuperar() {
  const captcha = useRecaptcha();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (captcha.missing) {
      setError(RECAPTCHA_MISSING);
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const result = await forgotPassword(email.trim(), captcha.token || undefined);
      setSent(result.message);
    } catch (requestError) {
      setError(requestError.message);
      captcha.reset();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Recuperar contraseña">
      {sent ? (
        <>
          <p className="auth-info" role="status">
            {sent}. Revisá tu correo: el link vence en 30 minutos.
          </p>
          <Link className="auth-link" to="/acceso">
            Volver al inicio de sesión
          </Link>
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <p className="auth-intro">
            Ingresá el email de tu cuenta y te enviamos un link para elegir una contraseña nueva.
          </p>
          <input
            type="email"
            placeholder="Correo electrónico"
            aria-label="Correo electrónico"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <Recaptcha key={captcha.widgetKey} onChange={captcha.onChange} />

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="login-btn" type="submit" disabled={submitting || !email}>
            {submitting ? "Enviando..." : "Enviar link"}
          </button>
          <Link className="auth-link" to="/acceso">
            Volver al inicio de sesión
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}

export default Recuperar;
