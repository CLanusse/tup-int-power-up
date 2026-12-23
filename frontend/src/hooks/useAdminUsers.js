import { useEffect, useState } from "react";
import {
  createUser,
  deleteUser,
  getUsers,
  updateUser,
  updateUserRole,
} from "../services/userService";

const EMPTY_USER = { nombre: "", email: "", password: "", rol: "usuario" };

/** Administración de cuentas: listado, alta, edición, baja y cambio de rol. */
export function useAdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_USER);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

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
  }, [reloadKey]);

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
      setUsers((current) => current.filter((item) => item.id !== target.id));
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
      const updated = await updateUserRole(target.id, newRol);
      setUsers((current) =>
        current.map((item) => (item.id === target.id ? { ...item, rol: updated.rol } : item)),
      );
      notify(`${target.nombre} ahora es ${newRol === "admin" ? "administrador" : "usuario"}.`);
    } catch (requestError) {
      fail(requestError);
    }
  }

  return {
    users,
    loading,
    error,
    success,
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
