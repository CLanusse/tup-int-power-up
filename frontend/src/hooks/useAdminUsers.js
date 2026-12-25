import { useCallback, useEffect, useState } from "react";
import {
  createUser,
  deleteUser,
  getUserPage,
  updateUser,
  updateUserRole,
} from "../services/userService";
import { useListQuery } from "./useListQuery";

const EMPTY_PAGE = { page: 1, totalPages: 1, total: 0 };

const EMPTY_USER = { nombre: "", email: "", password: "", rol: "usuario" };

/**
 * Administración de cuentas: listado con búsqueda (nombre o email) y filtro por rol
 * resueltos en el backend, más alta, edición, baja y cambio de rol.
 */
export function useAdminUsers() {
  // Búsqueda (retrasada 300 ms), rol, orden y página: todo viaja al backend.
  const list = useListQuery("createdAt:asc");
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [rol, setRolValue] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_USER);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const filters = { ...list.filterParams, rol };

  const setRol = useCallback(
    (value) => {
      setRolValue(value);
      list.resetPage();
    },
    [list],
  );

  useEffect(() => {
    let active = true;

    getUserPage({ ...list.params, rol })
      .then((data) => {
        if (!active) return;
        setUsers(data.users);
        setPagination(data.pagination || { ...EMPTY_PAGE, total: data.users.length });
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
  }, [list.params, rol, reloadKey]);

  function notify(message) {
    setError("");
    setSuccess(message);
  }

  function fail(requestError) {
    setSuccess("");
    setError(requestError.message);
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_USER);
    setFormOpen(true);
    setSuccess("");
  }

  function openEdit(target) {
    setEditingId(target.id);
    setForm({ nombre: target.nombre, email: target.email, password: "", rol: target.rol });
    setFormOpen(true);
    setSuccess("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
  }

  async function submitUser(event) {
    event.preventDefault();
    setSaving(true);

    try {
      if (editingId) {
        const { nombre, email, rol: newRol } = form;
        const updated = await updateUser(editingId, { nombre, email, rol: newRol });
        notify(`Se actualizó la cuenta de ${updated.nombre}.`);
      } else {
        const created = await createUser(form);
        notify(`Se creó la cuenta de ${created.nombre}.`);
      }
      closeForm();
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      fail(requestError);
    } finally {
      setSaving(false);
    }
  }

  async function removeUser(target) {
    if (
      !window.confirm(
        `¿Eliminar la cuenta de ${target.nombre}? Se borran también sus entrenamientos, rutinas y planes.`,
      )
    ) {
      return;
    }

    try {
      await deleteUser(target.id);
      // Se vuelve a pedir la página; si era la única cuenta de la página, la anterior.
      if (users.length === 1 && list.page > 1) {
        list.setPage(list.page - 1);
      } else {
        setReloadKey((key) => key + 1);
      }
      notify(`Se eliminó la cuenta de ${target.nombre}.`);
    } catch (requestError) {
      fail(requestError);
    }
  }

  async function changeRole(target, newRol) {
    const action =
      newRol === "admin"
        ? "otorgar permisos de administrador a"
        : "quitar los permisos de administrador a";
    if (!window.confirm(`¿Querés ${action} ${target.nombre}?`)) return;

    try {
      await updateUserRole(target.id, newRol);
      // Con el filtro de rol activo la cuenta puede dejar de corresponder a la página.
      setReloadKey((key) => key + 1);
      notify(`${target.nombre} ahora es ${newRol === "admin" ? "administrador" : "usuario"}.`);
    } catch (requestError) {
      fail(requestError);
    }
  }

  return {
    users,
    pagination,
    setPage: list.setPage,
    sortValue: list.sortValue,
    setSort: list.setSort,
    loading,
    error,
    success,
    search: list.search,
    setSearch: list.setSearch,
    rol,
    setRol,
    filters,
    formOpen,
    editing: Boolean(editingId),
    form,
    setForm,
    saving,
    openCreate,
    openEdit,
    closeForm,
    submitUser,
    removeUser,
    changeRole,
  };
}
