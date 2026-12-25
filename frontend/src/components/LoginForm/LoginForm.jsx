import { useState } from "react";
import { useAuth } from "../../context/useAuth";
import { RECAPTCHA_MISSING, useRecaptcha } from "../../hooks/useRecaptcha";
import Recaptcha from "../Recaptcha/Recaptcha";
import "./loginform.css";
import { Link } from "react-router-dom";

function LoginForm({ onLoginSuccess, onNeedsVerification }) {
  const { login } = useAuth();
  const captcha = useRecaptcha();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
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
      await login(email, password, captcha.token || undefined);
      if (onLoginSuccess) {
        onLoginSuccess();
      }
    } catch (error) {
      if (error.code === "EMAIL_NOT_VERIFIED" && onNeedsVerification) {
        onNeedsVerification(email.trim().toLowerCase());
        return;
      }
      setError(error.message);
      captcha.reset();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        placeholder="Correo electrónico"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <input
        type="password"
        placeholder="Contraseña"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      <Recaptcha key={captcha.widgetKey} onChange={captcha.onChange} />

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <button className="login-btn" type="submit" disabled={submitting}>
        {submitting ? "Ingresando..." : "Iniciar sesión"}
      </button>

      <Link className="auth-link" to="/recuperar">
        ¿Olvidaste tu contraseña?
      </Link>
    </form>
  );
}

export default LoginForm;
