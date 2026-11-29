import { useEffect, useState } from "react";
import { ShieldCheck, ShieldOff } from "lucide-react";
import ErrorNotice from "../components/Feedback/ErrorNotice";
import LoadingState from "../components/Feedback/LoadingState";
import SuccessNotice from "../components/Feedback/SuccessNotice";
import Layout from "../components/Layout/Layout";
import PageHeader from "../components/PageHeader/PageHeader";
import { useAuth } from "../context/useAuth";
import { getUsers, updateUserRole } from "../services/userService";
import "../styles/app.css";

function AdminUsuarios() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    getUsers()
      .then((data) => {
        if (active) setUsers(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function changeRole(target, rol) {
    const action =
      rol === "admin"
        ? "otorgar permisos de administrador a"
        : "quitar los permisos de administrador a";
    if (!window.confirm(`¿Querés ${action} ${target.nombre}?`)) return;

    try {
      const updated = await updateUserRole(target.id, rol);
      setUsers((current) =>
        current.map((item) => (item.id === target.id ? { ...item, rol: updated.rol } : item)),
      );
      setError("");
      setSuccess(`${target.nombre} ahora es ${rol === "admin" ? "administrador" : "usuario"}.`);
    } catch (requestError) {
      setSuccess("");
      setError(requestError.message);
    }
  }

  return (
    <Layout>
      <PageHeader
        eyebrow="Administración"
        title="Usuarios"
        description="Gestioná los roles de las cuentas. Los entrenamientos de cada usuario son privados."
      />
      <ErrorNotice message={error} />
      <SuccessNotice message={success} />

      {loading ? (
        <LoadingState message="Cargando usuarios..." />
      ) : (
        <section className="content-section">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Correo</th>
                <th scope="col">Rol</th>
                <th scope="col">Entrenamientos</th>
                <th scope="col">Alta</th>
                <th scope="col">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => {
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
                        {isAdminRow ? "Admin" : "Usuario"}
                      </span>
                    </td>
                    <td>{item.workoutCount}</td>
                    <td>{new Date(item.createdAt).toLocaleDateString("es-AR")}</td>
                    <td>
                      {!isSelf &&
                        (isAdminRow ? (
                          <button
                            className="ghost-button compact-button"
                            onClick={() => changeRole(item, "usuario")}
                            aria-label={`Quitar admin a ${item.nombre}`}
                          >
                            <ShieldOff size={15} /> Quitar admin
                          </button>
                        ) : (
                          <button
                            className="secondary-button compact-button"
                            onClick={() => changeRole(item, "admin")}
                            aria-label={`Hacer admin a ${item.nombre}`}
                          >
                            <ShieldCheck size={15} /> Hacer admin
                          </button>
                        ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </Layout>
  );
}

export default AdminUsuarios;
