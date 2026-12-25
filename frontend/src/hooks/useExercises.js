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
  // Después de crear, editar o borrar se vuelven a pedir las páginas visibles, con los
  // mismos filtros, orden y página: la vista no arma el listado en memoria.
  const [reloadKey, setReloadKey] = useState(0);
  const [groupReloadKey, setGroupReloadKey] = useState(0);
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
  }, [list.params, difficulty, groupId, reloadKey]);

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
  }, [groupList.params, groupReloadKey]);

  function reloadExercises() {
    setReloadKey((key) => key + 1);
  }

  function reloadGroupPage() {
    setGroupReloadKey((key) => key + 1);
  }

  // Al borrar el único registro de una página que no es la primera, se pasa a la anterior.
  function reloadAfterDelete(query, visibleCount, reload) {
    if (visibleCount === 1 && query.page > 1) {
      query.setPage(query.page - 1);
    } else {
      reload();
    }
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

      reloadExercises();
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
      reloadAfterDelete(list, exercises.length, reloadExercises);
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
      reloadGroupPage();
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
      // Los ejercicios muestran el nombre del grupo y el orden por nombre puede cambiar.
      reloadExercises();
      reloadGroupPage();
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
      if (String(group.id) === groupId) setGroupId("");
      reloadExercises();
      reloadAfterDelete(groupList, groupPage.items.length, reloadGroupPage);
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
