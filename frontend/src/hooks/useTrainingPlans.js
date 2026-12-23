import { useCallback, useEffect, useRef, useState } from "react";
import { LIST_PAGE_SIZE, useListQuery } from "./useListQuery";
import { getProgramAdherence } from "../services/metricsService";
import { getRoutines } from "../services/routineService";
import {
  createProgramWeek,
  createScheduledWorkout,
  createTrainingProgram,
  deleteProgramWeek,
  deleteScheduledWorkout,
  deleteTrainingProgram,
  getTrainingProgram,
  getTrainingProgramPage,
  updateProgramWeek,
  updateScheduledWorkout,
  updateTrainingProgram,
} from "../services/planningService";

const EMPTY_PROGRAM = {
  nombre: "",
  descripcion: "",
  objetivo: "",
  fechaInicio: "",
  fechaFin: "",
  estado: "activo",
  global: false,
};

const EMPTY_WEEK = {
  numeroSemana: "",
  nombre: "",
  objetivo: "",
  notas: "",
  esDescarga: false,
};

const EMPTY_SCHEDULED_WORKOUT = {
  workoutTemplateId: "",
  nombre: "",
  diaSemana: "",
  fechaProgramada: "",
  orden: "",
  notas: "",
};

function toDateInput(value) {
  return value ? String(value).slice(0, 10) : "";
}

/** Una fecha vacía se envía como null para poder borrarla al editar. */
function dateOrNull(value) {
  return value ? value : null;
}

/** Mapa scheduledWorkoutId -> sesión del reporte de cumplimiento. */
function indexAdherence(program) {
  const sessions = new Map();
  for (const week of program?.semanas || []) {
    for (const session of week.sesiones) sessions.set(session.scheduledWorkoutId, session);
  }
  return sessions;
}

const DEFAULT_SORT = "createdAt:desc";
const EMPTY_PAGE = { page: 1, totalPages: 1, total: 0 };

function pageOf(data) {
  return data.pagination || { ...EMPTY_PAGE, total: data.trainingPrograms.length };
}

export function useTrainingPlans() {
  const [programs, setPrograms] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGE);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [routines, setRoutines] = useState([]);
  const [adherence, setAdherence] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Búsqueda (retrasada 300 ms), estado, orden y página: todo viaja al backend.
  const list = useListQuery(DEFAULT_SORT);
  const [estado, setEstadoValue] = useState("");
  const filters = { ...list.filterParams, estado };
  const filtersReady = useRef(false);

  const setEstado = useCallback(
    (value) => {
      setEstadoValue(value);
      list.resetPage();
    },
    [list],
  );

  const [programFormOpen, setProgramFormOpen] = useState(false);
  const [editingProgramId, setEditingProgramId] = useState(null);
  const [programForm, setProgramForm] = useState(EMPTY_PROGRAM);

  const [weekFormOpen, setWeekFormOpen] = useState(false);
  const [editingWeekId, setEditingWeekId] = useState(null);
  const [weekForm, setWeekForm] = useState(EMPTY_WEEK);

  const [scheduledFormOpen, setScheduledFormOpen] = useState(false);
  const [editingScheduledId, setEditingScheduledId] = useState(null);
  const [scheduledWeekId, setScheduledWeekId] = useState(null);
  const [scheduledForm, setScheduledForm] = useState(EMPTY_SCHEDULED_WORKOUT);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [sort, order] = DEFAULT_SORT.split(":");
        const [programPage, routineData] = await Promise.all([
          getTrainingProgramPage({ sort, order, page: 1, limit: LIST_PAGE_SIZE }),
          getRoutines(),
        ]);

        if (!active) return;

        const programData = programPage.trainingPrograms;
        setPrograms(programData);
        setPagination(pageOf(programPage));
        setRoutines(routineData);

        if (programData.length > 0) {
          const [detail, [report]] = await Promise.all([
            getTrainingProgram(programData[0].id),
            getProgramAdherence(programData[0].id),
          ]);
          if (active) {
            setSelectedProgram(detail);
            setAdherence(report || null);
          }
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  // Al cambiar la búsqueda, el estado, el orden o la página se vuelve a pedir el listado.
  // La primera vez lo carga el efecto inicial; el plan seleccionado se mantiene aunque no
  // esté en la página visible.
  useEffect(() => {
    if (!filtersReady.current) {
      filtersReady.current = true;
      return undefined;
    }
    let active = true;

    getTrainingProgramPage({ ...list.params, estado })
      .then((data) => {
        if (!active) return;
        setPrograms(data.trainingPrograms);
        setPagination(pageOf(data));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });

    return () => {
      active = false;
    };
  }, [list.params, estado]);

  async function loadProgram(programId) {
    const [detail, [report]] = await Promise.all([
      getTrainingProgram(programId),
      getProgramAdherence(programId),
    ]);
    setSelectedProgram(detail);
    setAdherence(report || null);
  }

  async function selectProgram(programId) {
    setError("");
    try {
      await loadProgram(programId);
      closeEditors();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function reloadPrograms(preferredId) {
    const data = await getTrainingProgramPage({ ...list.params, estado });
    const nextPrograms = data.trainingPrograms;
    setPrograms(nextPrograms);
    setPagination(pageOf(data));

    const nextId =
      preferredId && nextPrograms.some((program) => program.id === preferredId)
        ? preferredId
        : nextPrograms[0]?.id;

    if (nextId) {
      await loadProgram(nextId);
    } else {
      setSelectedProgram(null);
      setAdherence(null);
    }
  }

  async function refreshSelectedProgram() {
    if (!selectedProgram) return;
    await loadProgram(selectedProgram.id);
  }

  function closeEditors() {
    setProgramFormOpen(false);
    setWeekFormOpen(false);
    setScheduledFormOpen(false);
  }

  function openCreateProgram() {
    closeEditors();
    setEditingProgramId(null);
    setProgramForm(EMPTY_PROGRAM);
    setProgramFormOpen(true);
  }

  function openEditProgram(program) {
    closeEditors();
    setEditingProgramId(program.id);
    setProgramForm({
      nombre: program.nombre,
      descripcion: program.descripcion || "",
      objetivo: program.objetivo || "",
      fechaInicio: toDateInput(program.fechaInicio),
      fechaFin: toDateInput(program.fechaFin),
      estado: program.estado || "activo",
      global: program.userId === null,
    });
    setProgramFormOpen(true);
  }

  async function submitProgram(event) {
    event.preventDefault();
    setError("");

    try {
      const { global, ...fields } = programForm;
      const payload = {
        ...fields,
        fechaInicio: dateOrNull(programForm.fechaInicio),
        fechaFin: dateOrNull(programForm.fechaFin),
        ...(!editingProgramId && global ? { global: true } : {}),
      };
      const saved = editingProgramId
        ? await updateTrainingProgram(editingProgramId, payload)
        : await createTrainingProgram(payload);

      await reloadPrograms(saved.id);
      setProgramFormOpen(false);
      setEditingProgramId(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeProgram(program) {
    if (!window.confirm(`¿Eliminar el plan ${program.nombre}?`)) return;

    try {
      await deleteTrainingProgram(program.id);
      await reloadPrograms();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function openCreateWeek() {
    closeEditors();
    const weeks = selectedProgram?.weeks || [];
    const nextWeek = Math.max(0, ...weeks.map((week) => week.numeroSemana)) + 1;

    setEditingWeekId(null);
    setWeekForm({ ...EMPTY_WEEK, numeroSemana: String(nextWeek) });
    setWeekFormOpen(true);
  }

  function openEditWeek(week) {
    closeEditors();
    setEditingWeekId(week.id);
    setWeekForm({
      numeroSemana: String(week.numeroSemana),
      nombre: week.nombre || "",
      objetivo: week.objetivo || "",
      notas: week.notas || "",
      esDescarga: Boolean(week.esDescarga),
    });
    setWeekFormOpen(true);
  }

  async function submitWeek(event) {
    event.preventDefault();
    if (!selectedProgram) return;
    setError("");

    try {
      const payload = {
        trainingProgramId: selectedProgram.id,
        numeroSemana: Number(weekForm.numeroSemana),
        nombre: weekForm.nombre,
        objetivo: weekForm.objetivo,
        notas: weekForm.notas,
        esDescarga: weekForm.esDescarga,
      };

      if (editingWeekId) {
        await updateProgramWeek(editingWeekId, payload);
      } else {
        await createProgramWeek(payload);
      }

      await refreshSelectedProgram();
      setWeekFormOpen(false);
      setEditingWeekId(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeWeek(week) {
    if (!window.confirm(`¿Eliminar la semana ${week.numeroSemana}?`)) return;

    try {
      await deleteProgramWeek(week.id);
      await refreshSelectedProgram();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function openCreateScheduledWorkout(week) {
    closeEditors();
    const sessions = week.scheduledWorkouts || [];
    const nextOrder = Math.max(0, ...sessions.map((session) => session.orden)) + 1;

    setEditingScheduledId(null);
    setScheduledWeekId(week.id);
    const usableRoutines =
      selectedProgram?.userId === null
        ? routines.filter((routine) => routine.userId === null)
        : routines;
    setScheduledForm({
      ...EMPTY_SCHEDULED_WORKOUT,
      workoutTemplateId: usableRoutines[0]?.id ? String(usableRoutines[0].id) : "",
      orden: String(nextOrder),
    });
    setScheduledFormOpen(true);
  }

  function openEditScheduledWorkout(week, scheduledWorkout) {
    closeEditors();
    setEditingScheduledId(scheduledWorkout.id);
    setScheduledWeekId(week.id);
    setScheduledForm({
      workoutTemplateId: String(scheduledWorkout.workoutTemplateId),
      nombre: scheduledWorkout.nombre,
      diaSemana: scheduledWorkout.diaSemana ? String(scheduledWorkout.diaSemana) : "",
      fechaProgramada: toDateInput(scheduledWorkout.fechaProgramada),
      orden: String(scheduledWorkout.orden),
      notas: scheduledWorkout.notas || "",
    });
    setScheduledFormOpen(true);
  }

  async function submitScheduledWorkout(event) {
    event.preventDefault();
    if (!scheduledWeekId) return;
    setError("");

    try {
      const payload = {
        programWeekId: scheduledWeekId,
        workoutTemplateId: Number(scheduledForm.workoutTemplateId),
        nombre: scheduledForm.nombre,
        diaSemana: scheduledForm.diaSemana ? Number(scheduledForm.diaSemana) : null,
        fechaProgramada: dateOrNull(scheduledForm.fechaProgramada),
        orden: Number(scheduledForm.orden),
        notas: scheduledForm.notas,
      };

      if (editingScheduledId) {
        await updateScheduledWorkout(editingScheduledId, payload);
      } else {
        await createScheduledWorkout(payload);
      }

      await refreshSelectedProgram();
      setScheduledFormOpen(false);
      setEditingScheduledId(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function removeScheduledWorkout(scheduledWorkout) {
    if (!window.confirm(`¿Eliminar ${scheduledWorkout.nombre}?`)) return;

    try {
      await deleteScheduledWorkout(scheduledWorkout.id);
      await refreshSelectedProgram();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  // Un plan global solo puede programar rutinas globales.
  const availableRoutines =
    selectedProgram?.userId === null
      ? routines.filter((routine) => routine.userId === null)
      : routines;

  return {
    programs,
    pagination,
    setPage: list.setPage,
    sortValue: list.sortValue,
    setSort: list.setSort,
    search: list.search,
    setSearch: list.setSearch,
    estado,
    setEstado,
    filters,
    selectedProgram,
    routines: availableRoutines,
    adherence,
    adherenceBySession: indexAdherence(adherence),
    loading,
    error,
    programFormOpen,
    editingProgram: Boolean(editingProgramId),
    programForm,
    setProgramForm,
    weekFormOpen,
    editingWeek: Boolean(editingWeekId),
    weekForm,
    setWeekForm,
    scheduledFormOpen,
    editingScheduledWorkout: Boolean(editingScheduledId),
    scheduledForm,
    setScheduledForm,
    selectProgram,
    openCreateProgram,
    openEditProgram,
    submitProgram,
    removeProgram,
    openCreateWeek,
    openEditWeek,
    submitWeek,
    removeWeek,
    openCreateScheduledWorkout,
    openEditScheduledWorkout,
    submitScheduledWorkout,
    removeScheduledWorkout,
    closeEditors,
  };
}
