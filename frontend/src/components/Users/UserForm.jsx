/** Alta y edición de una cuenta desde la administración. */
function UserForm({ form, editing, saving, onChange, onSubmit, onCancel }) {
  const update = (field, value) => onChange({ ...form, [field]: value });

  return (
    <form
      className="content-section editor-form"
      onSubmit={onSubmit}
      aria-label="Formulario de usuario"
    >
      <div className="section-heading">
        <div>
          <span className="eyebrow">Cuenta</span>
          <h2>{editing ? "Editar usuario" : "Nuevo usuario"}</h2>
        </div>
      </div>

      <div className="form-grid two-columns">
        <label>
          Nombre
          <input
            value={form.nombre}
            onChange={(event) => update("nombre", event.target.value)}
            required
            minLength={2}
          />
        </label>
        <label>
          Correo
          <input
            type="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            required
          />
        </label>
        {!editing && (
          <label>
            Contraseña
            <input
              type="password"
              value={form.password}
              onChange={(event) => update("password", event.target.value)}
              minLength={6}
              required
            />
          </label>
        )}
        <label>
          Rol
          <select value={form.rol} onChange={(event) => update("rol", event.target.value)}>
            <option value="usuario">Usuario</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      </div>

      {!editing && (
        <p className="muted">
          La cuenta se crea verificada: la persona puede iniciar sesión con esa contraseña.
        </p>
      )}

      <div className="form-actions">
        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? "Guardando..." : editing ? "Guardar cambios" : "Crear usuario"}
        </button>
        <button className="ghost-button" type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default UserForm;
