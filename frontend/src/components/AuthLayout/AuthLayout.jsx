import "../AuthModal/authModal.css";

/** Marco de las pantallas públicas de acceso (verificar, recuperar, restablecer). */
function AuthLayout({ title, children }) {
  return (
    <div className="auth-page">
      <div className="auth-brand">
        <span>POWERUP</span>
        <h1>Tu entrenamiento, medido de verdad.</h1>
        <p>Registrá cada serie y seguí tu evolución sesión a sesión.</p>
      </div>
      <div className="auth-panel">
        <div className="modal">
          <h2>{title}</h2>
          {children}
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;
