import { useState } from "react";
import { useAuth } from "../../context/useAuth";
import { RECAPTCHA_MISSING, useRecaptcha } from "../../hooks/useRecaptcha";
import Recaptcha from "../Recaptcha/Recaptcha";
import "./registerform.css";

/**
 * Registro: crea la cuenta sin verificar. La API envía un código de 6 dígitos por correo
 * y onRegisterSuccess(email) lleva a la pantalla donde se ingresa.
 */
function RegisterForm({ onRegisterSuccess }) {
  const { register } = useAuth();
  const captcha = useRecaptcha();
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }

    if (captcha.missing) {
      setError(RECAPTCHA_MISSING);
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const result = await register(nombre, email, password, captcha.token || undefined);
      if (onRegisterSuccess) {
        onRegisterSuccess(result?.email || email.trim().toLowerCase());
      }
    } catch (error) {
      setError(error.message);
      captcha.reset();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        placeholder="Nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
      />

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

      <input
        type="password"
        placeholder="Confirmar contraseña"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
      />

      <Recaptcha key={captcha.widgetKey} onChange={captcha.onChange} />

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <button className="login-btn" type="submit" disabled={submitting}>
        {submitting ? "Creando cuenta..." : "Registrarse"}
      </button>
    </form>
  );
}

export default RegisterForm;
