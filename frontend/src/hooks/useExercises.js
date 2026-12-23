import { useCallback, useEffect, useState } from "react";
import { useListQuery } from "./useListQuery";
import {
  createExercise,
  createMuscleGroup,
  deleteExercise,
  deleteMuscleGroup,
  getExercisePage,
  getMuscleGroupPage,
  getMuscleGroups,
  updateExercise,
  updateMuscleGroup,
} from "../services/exerciseService";
import { EMPTY_EXERCISE, exerciseFormToPayload, exerciseToForm } from "../utils/exerciseUtils";

function byName(a, b) {
  return a.nombre.localeCompare(b.nombre, "es");
}

const EMPTY_PAGE = { page: 1, totalPages: 1, total: 0 };

export function useExercises() {
  // Listado de ejercicios y listado del gestor de grupos: búsqueda, orden y página en el backend.
  const list = useListQuery("nombre:asc");
  const groupList = useListQuery("nombre:asc", 8);
  const [exercises, setExercises] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGE);
  const [groups, setGroups] = useState([]);
  const [groupPage, setGroupPage] = useState({ items: [], pagination: EMPTY_PAGE });
  const [loading, setLoading] = useState(true);
  const [difficulty, setDifficultyValue] = useState("");
  const [groupId, setGroupIdValue] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_EXERCISE);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  // Filtros del listado (sin página): los usa también la exportación.
  const filters = { ...list.filterParams, dificultad: difficulty, muscleGroupId: groupId };

  const setDifficulty = useCallback(
    (value) => {
      setDifficultyValue(value);
      list.resetPage();
    },
    [list],
  );

  const setGroupId = useCallback(
    (value) => {
      setGroupIdValue(value);
      list.resetPage();
    },
    [list],
  );

  // Búsqueda (texto retrasado 300 ms), dificultad, grupo, orden y página viajan al backend:
  // la vista nunca filtra ni ordena el catálogo completo en el navegador.
  useEffect(() => {
    let active = true;

    getExercisePage({ ...list.params, dificultad: difficulty, muscleGroupId: groupId })
      .then((data) => {
        if (!active) return;
        setExercises(data.exercises);
        setPagination(data.pagination || { ...EMPTY_PAGE, total: data.exercises.length });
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
  }, [list.params, difficulty, groupId]);

  // Todos los grupos: los usan los selectores del filtro y del formulario.
  useEffect(() => {
    let active = true;
    getMuscleGroups()
      .then((data) => {
        if (active) setGroups(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, []);

  // Listado paginado del gestor de grupos.
  useEffect(() => {
    let active = true;
    getMuscleGroupPage(groupList.params)
      .then((data) => {
        if (active) {
          setGroupPage({
            items: data.muscleGroups,
            pagination: data.pagination || { ...EMPTY_PAGE, total: data.muscleGroups.length },
          });
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [groupList.params]);

  // Los cambios de grupos se reflejan en la página visible sin volver a pedirla.
  function updateGroupPage(update, totalDelta = 0) {
    setGroupPage((current) => ({
      items: update(current.items),
      pagination: {
        ...current.pagination,
        total: Math.max(0, current.pagination.total + totalDelta),
      },
    }));
  }

  function notify(message) {
    setError("");
    setSuccess(message);
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_EXERCISE);
    setFormOpen(true);
    setSuccess("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
  }

  function openEdit(exercise) {
    setEditingId(exercise.id);
    setForm(exerciseToForm(exercise));
    setFormOpen(true);
    setSuccess("");
  }

  async function submitExercise(event) {
    event.preventDefault();
    setError("");

    try {
      const payload = exerciseFormToPayload(form, { creating: !editingId });
      const saved = editingId
        ? await updateExercise(editingId, payload)
        : await createExercise(payload);

      setExercises((current) =>
        (editingId
          ? current.map((item) => (item.id === editingId ? saved : item))
          : [...current, saved]
        ).sort(byName),
      );
      if (!editingId) setPagination((current) => ({ ...current, total: current.total + 1 }));
      notify(editingId ? `Se actualizó ${saved.nombre}.` : `Se creó ${saved.nombre}.`);
      closeForm();
      setSelectedId(saved.id);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeExercise(exercise) {
    if (!window.confirm(`¿Eliminar ${exercise.nombre}?`)) return;

    try {
      await deleteExercise(exercise.id);
      setExercises((current) => current.filter((item) => item.id !== exercise.id));
      setPagination((current) => ({ ...current, total: Math.max(0, current.total - 1) }));
      notify(`Se eliminó ${exercise.nombre}.`);
    } catch (requestError) {
      setSuccess("");
      setError(requestError.message);
    }
  }

  async function addGroup(nombre, global = false) {
    setError("");
    try {
      const created = await createMuscleGroup(global ? { nombre, global: true } : { nombre });
      setGroups((current) => [...current, created].sort(byName));
      updateGroupPage((items) => [...items, created], 1);
      notify(`Se creó el grupo ${created.nombre}.`);
      return true;
    } catch (requestError) {
      setSuccess("");
      setError(requestError.message);
      return false;
    }
  }

  async function renameGroup(group, nombre) {
    setError("");
    try {
      const updated = await updateMuscleGroup(group.id, { nombre });
      setGroups((current) =>
        current.map((item) => (item.id === group.id ? updated : item)).sort(byName),
      );
      // Los ejercicios muestran el nombre del grupo: se actualiza en memoria.
      setExercises((current) =>
        current.map((exercise) => ({
          ...exercise,
          muscleGroups: exercise.muscleGroups?.map((item) =>
            item.id === group.id ? updated : item,
          ),
        })),
      );
      updateGroupPage((items) => items.map((item) => (item.id === group.id ? updated : item)));
      notify(`Se renombró el grupo a ${updated.nombre}.`);
      return true;
    } catch (requestError) {
      setSuccess("");
      setError(requestError.message);
      return false;
    }
  }

  async function removeGroup(group) {
    if (!window.confirm(`¿Eliminar el grupo ${group.nombre}? Los ejercicios se conservan.`)) return;

    try {
      await deleteMuscleGroup(group.id);
      setGroups((current) => current.filter((item) => item.id !== group.id));
      setExercises((current) =>
        current.map((exercise) => ({
          ...exercise,
          muscleGroups: exercise.muscleGroups?.filter((item) => item.id !== group.id),
        })),
      );
      if (String(group.id) === groupId) setGroupId("");
      updateGroupPage((items) => items.filter((item) => item.id !== group.id), -1);
      notify(`Se eliminó el grupo ${group.nombre}.`);
    } catch (requestError) {
      setSuccess("");
      setError(requestError.message);
    }
  }

  return {
    exercises,
    totalExercises: pagination.total,
    pagination,
    setPage: list.setPage,
    sortValue: list.sortValue,
    setSort: list.setSort,
    filters,
    groups,
    groupPage,
    groupList,
    loading,
    search: list.search,
    setSearch: list.setSearch,
    difficulty,
    setDifficulty,
    groupId,
    setGroupId,
    selectedId,
    setSelectedId,
    editing: Boolean(editingId),
    form,
    setForm,
    formOpen,
    openCreate,
    closeForm,
    openEdit,
    error,
    success,
    submitExercise,
    removeExercise,
    addGroup,
    renameGroup,
    removeGroup,
  };
}
