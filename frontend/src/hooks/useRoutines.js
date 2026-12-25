import { useEffect, useState } from "react";
import { useListQuery } from "./useListQuery";
import { getExercises } from "../services/exerciseService";
import {
  createRoutine,
  deleteRoutine,
  getRoutinePage,
  updateRoutine,
} from "../services/routineService";
import { createEmptyExerciseLine } from "../utils/exerciseLineUtils";
import {
  EMPTY_ROUTINE,
  routineFormToPayload,
  routineLinesToForm,
  routineToForm,
} from "../utils/routineUtils";

const EMPTY_PAGE = { page: 1, totalPages: 1, total: 0 };

export function useRoutines() {
  // Búsqueda (retrasada 300 ms), orden y página se resuelven en el backend.
  const list = useListQuery("createdAt:desc");
  const [routines, setRoutines] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGE);
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_ROUTINE);
  const [lines, setLines] = useState([createEmptyExerciseLine()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  // Después de crear, editar o borrar se vuelve a pedir la página visible, con la misma
  // búsqueda, orden y página: la vista no arma el listado en memoria.
  const [reloadKey, setReloadKey] = useState(0);

  // Todos los ejercicios: los usa el formulario de la rutina.
  useEffect(() => {
    let active = true;
    getExercises()
      .then((exerciseData) => {
        if (active) setExercises(exerciseData);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    getRoutinePage(list.params)
      .then((data) => {
        if (!active) return;
        setRoutines(data.workoutTemplates);
        setPagination(data.pagination || { ...EMPTY_PAGE, total: data.workoutTemplates.length });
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
  }, [list.params, reloadKey]);

  function toggleRoutine(routine) {
    setExpandedId((current) => (current === routine.id ? null : routine.id));
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_ROUTINE);
    setLines([createEmptyExerciseLine()]);
    setFormOpen(true);
    setSuccess("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
  }

  function openEdit(routine) {
    setEditingId(routine.id);
    setForm(routineToForm(routine));
    const routineLines = routineLinesToForm(routine);
    setLines(routineLines.length > 0 ? routineLines : [createEmptyExerciseLine()]);
    setFormOpen(true);
    setSuccess("");
  }

  async function submitRoutine(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      // La rutina y sus ejercicios se guardan juntos: si algo falla, no queda a medias.
      const payload = routineFormToPayload(form, lines, { creating: !editingId });
      const saved = editingId
        ? await updateRoutine(editingId, payload)
        : await createRoutine(payload);

      setReloadKey((key) => key + 1);
      setSuccess(
        editingId
          ? `Se actualizó la rutina ${saved.nombre}.`
          : `Se creó la rutina ${saved.nombre}.`,
      );
      closeForm();
      setExpandedId(saved.id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeRoutine(routine) {
    if (!window.confirm(`¿Eliminar ${routine.nombre}?`)) return;

    try {
      await deleteRoutine(routine.id);
      // Si era la única de la página, se pasa a la anterior.
      if (routines.length === 1 && list.page > 1) {
        list.setPage(list.page - 1);
      } else {
        setReloadKey((key) => key + 1);
      }
      setError("");
      setSuccess(`Se eliminó la rutina ${routine.nombre}.`);
    } catch (requestError) {
      setSuccess("");
      setError(requestError.message);
    }
  }

  return {
    search: list.search,
    setSearch: list.setSearch,
    query: list.q,
    filterParams: list.filterParams,
    sortValue: list.sortValue,
    setSort: list.setSort,
    pagination,
    setPage: list.setPage,
    routines,
    exercises,
    loading,
    expandedId,
    formOpen,
    editing: Boolean(editingId),
    editingRoutine: routines.find((routine) => routine.id === editingId) || null,
    form,
    setForm,
    lines,
    setLines,
    saving,
    error,
    success,
    toggleRoutine,
    openCreate,
    closeForm,
    openEdit,
    submitRoutine,
    removeRoutine,
  };
}
