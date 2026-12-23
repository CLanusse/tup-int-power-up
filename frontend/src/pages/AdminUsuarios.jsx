import { Pencil, Plus, ShieldCheck, ShieldOff, Trash2, X } from "lucide-react";
import ErrorNotice from "../components/Feedback/ErrorNotice";
import LoadingState from "../components/Feedback/LoadingState";
import SuccessNotice from "../components/Feedback/SuccessNotice";
import Layout from "../components/Layout/Layout";
import PageHeader from "../components/PageHeader/PageHeader";
import UserForm from "../components/Users/UserForm";
import { useAuth } from "../context/useAuth";
import { useAdminUsers } from "../hooks/useAdminUsers";
import "../styles/app.css";

const ROLES = { usuario: "Usuario", admin: "Admin" };

const formatDate = (value) => new Date(value).toLocaleDateString("es-AR");

function AdminUsuarios() {
  const { user: currentUser } = useAuth();
  const admin = useAdminUsers();

  return (
    <Layout>
      <PageHeader
        eyebrow="Administración"
        title="Usuarios"
        description="Gestioná las cuentas y sus roles. Los entrenamientos de cada usuario son privados."
        action={
          <button
            className="primary-button"
            onClick={admin.formOpen ? admin.closeForm : admin.openCreate}
          >
            {admin.formOpen ? <X size={18} /> : <Plus size={18} />}
            {admin.formOpen ? "Cancelar" : "Nuevo usuario"}
          </button>
        }
      />
      <ErrorNotice message={admin.error} />
      <SuccessNotice message={admin.success} />

      {admin.formOpen && (
        <UserForm
          form={admin.form}
          editing={admin.editing}
          saving={admin.saving}
          onChange={admin.setForm}
          onSubmit={admin.submitUser}
          onCancel={admin.closeForm}
        />
      )}

      {admin.loading ? (
        <LoadingState message="Cargando usuarios..." />
      ) : (
        <section className="content-section">
          <p className="muted result-count">{admin.users.length} cuentas</p>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Correo</th>
                <th scope="col">Rol</th>
                <th scope="col">Verificada</th>
                <th scope="col">Entrenamientos</th>
                <th scope="col">Alta</th>
                <th scope="col">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {admin.users.map((item) => {
                const isSelf = item.id === currentUser?.id;
                const isAdminRow = item.rol === "admin";

                return (
                  <tr key={item.id}>
                    <td>
                      {item.nombre} {isSelf && <span className="muted">(vos)</span>}
                    </td>
                    <td>{item.email}</td>
                    <td>
                      <span className={`ownership-badge ${isAdminRow ? "is-global" : ""}`}>
                        {ROLES[item.rol]}
                      </span>
                    </td>
                    <td>{item.verificado ? "Sí" : "No"}</td>
                    <td>{item.workoutCount}</td>
                    <td>{formatDate(item.createdAt)}</td>
                    <td className="row-actions">
                      {!isSelf && (
                        <>
                          {isAdminRow ? (
                            <button
                              className="ghost-button compact-button"
                              onClick={() => admin.changeRole(item, "usuario")}
                              aria-label={`Quitar admin a ${item.nombre}`}
                            >
                              <ShieldOff size={15} /> Quitar admin
                            </button>
                          ) : (
                            <button
                              className="secondary-button compact-button"
                              onClick={() => admin.changeRole(item, "admin")}
                              aria-label={`Hacer admin a ${item.nombre}`}
                            >
                              <ShieldCheck size={15} /> Hacer admin
                            </button>
                          )}
                          <button
                            className="icon-button"
                            onClick={() => admin.openEdit(item)}
                            aria-label={`Editar ${item.nombre}`}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            className="icon-button"
                            onClick={() => admin.removeUser(item)}
                            aria-label={`Eliminar ${item.nombre}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {admin.users.length === 0 && (
            <div className="empty-state">
              <p>No hay cuentas.</p>
            </div>
          )}
        </section>
      )}
    </Layout>
  );
}

export default AdminUsuarios;
