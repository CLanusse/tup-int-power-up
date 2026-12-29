import { Pencil, Plus, Search, ShieldCheck, ShieldOff, Trash2, X } from "lucide-react";
import ExportMenu from "../components/Common/ExportMenu";
import Pagination from "../components/Common/Pagination";
import SortSelect from "../components/Common/SortSelect";
import ErrorNotice from "../components/Feedback/ErrorNotice";
import LoadingState from "../components/Feedback/LoadingState";
import SuccessNotice from "../components/Feedback/SuccessNotice";
import Layout from "../components/Layout/Layout";
import PageHeader from "../components/PageHeader/PageHeader";
import UserForm from "../components/Users/UserForm";
import { useAuth } from "../context/useAuth";
import { useAdminUsers } from "../hooks/useAdminUsers";
import { getUsers } from "../services/userService";
import { describeFilters } from "../utils/exportUtils";
import "../styles/app.css";

const ROLES = { usuario: "Usuario", admin: "Admin" };

const SORT_OPTIONS = [
  { value: "createdAt:asc", label: "Alta: más antiguas" },
  { value: "createdAt:desc", label: "Alta: más recientes" },
  { value: "nombre:asc", label: "Nombre (A-Z)" },
  { value: "nombre:desc", label: "Nombre (Z-A)" },
  { value: "email:asc", label: "Email (A-Z)" },
  { value: "rol:asc", label: "Rol" },
  { value: "workoutCount:desc", label: "Más entrenamientos" },
];

const formatDate = (value) => new Date(value).toLocaleDateString("es-AR");

const EXPORT_COLUMNS = [
  { header: "Nombre", value: (user) => user.nombre },
  { header: "Email", value: (user) => user.email },
  { header: "Rol", value: (user) => ROLES[user.rol] || user.rol },
  { header: "Verificada", value: (user) => (user.verificado ? "Sí" : "No") },
  { header: "Entrenamientos", value: (user) => user.workoutCount ?? 0 },
  { header: "Alta", value: (user) => formatDate(user.createdAt) },
];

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

      <div className="list-toolbar">
        <label className="search-field">
          <Search size={17} />
          <input
            value={admin.search}
            onChange={(event) => admin.setSearch(event.target.value)}
            placeholder="Buscar por nombre o email"
            aria-label="Buscar usuario"
          />
        </label>
        <select
          aria-label="Filtrar rol"
          value={admin.rol}
          onChange={(event) => admin.setRol(event.target.value)}
        >
          <option value="">Todos los roles</option>
          <option value="usuario">Usuarios</option>
          <option value="admin">Admins</option>
        </select>
        <SortSelect options={SORT_OPTIONS} value={admin.sortValue} onChange={admin.setSort} />
        <ExportMenu
          table="usuarios"
          title="Usuarios"
          columns={EXPORT_COLUMNS}
          filtersLabel={describeFilters([
            ["Búsqueda", admin.filters.q],
            ["Rol", ROLES[admin.rol]],
          ])}
          fetchRows={(scope) => getUsers(scope === "all" ? {} : admin.filters)}
        />
      </div>

      {admin.loading ? (
        <LoadingState message="Cargando usuarios..." />
      ) : (
        <section className="content-section">
          <p className="muted result-count">{admin.pagination.total} cuentas</p>
          <div className="table-scroll" role="region" aria-label="Tabla de usuarios" tabIndex={0}>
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
                      <td>
                        {!isSelf && (
                          <div className="row-actions">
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
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {admin.users.length === 0 && (
            <div className="empty-state">
              <p>No hay cuentas que coincidan con la búsqueda.</p>
            </div>
          )}
          <Pagination
            page={admin.pagination.page}
            totalPages={admin.pagination.totalPages}
            total={admin.pagination.total}
            onPageChange={admin.setPage}
          />
        </section>
      )}
    </Layout>
  );
}

export default AdminUsuarios;
