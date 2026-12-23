import { Plus, Search, X } from "lucide-react";
import ExportMenu from "../components/Common/ExportMenu";
import Pagination from "../components/Common/Pagination";
import SortSelect from "../components/Common/SortSelect";
import ErrorNotice from "../components/Feedback/ErrorNotice";
import LoadingState from "../components/Feedback/LoadingState";
import SuccessNotice from "../components/Feedback/SuccessNotice";
import Layout from "../components/Layout/Layout";
import PageHeader from "../components/PageHeader/PageHeader";
import RoutineForm from "../components/Routines/RoutineForm";
import RoutineList from "../components/Routines/RoutineList";
import { useAuth } from "../context/useAuth";
import { useRoutines } from "../hooks/useRoutines";
import { getRoutines } from "../services/routineService";
import { describeFilters } from "../utils/exportUtils";

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Más recientes" },
  { value: "nombre:asc", label: "Nombre (A-Z)" },
  { value: "nombre:desc", label: "Nombre (Z-A)" },
  { value: "tiempoEstimado:asc", label: "Duración: más cortas" },
  { value: "tiempoEstimado:desc", label: "Duración: más largas" },
];

const EXPORT_COLUMNS = [
  { header: "Nombre", value: (routine) => routine.nombre },
  { header: "Tipo", value: (routine) => (routine.userId === null ? "Global" : "Personal") },
  { header: "Ejercicios", value: (routine) => routine.workoutTemplateExercises?.length ?? 0 },
  { header: "Grupo", value: (routine) => routine.grupoMuscularEtiqueta || "" },
  { header: "Dificultad", value: (routine) => routine.dificultad || "" },
  { header: "Duración (min)", value: (routine) => routine.tiempoEstimado ?? "" },
  { header: "Descripción", value: (routine) => routine.descripcion || "" },
];
import "../styles/app.css";

function Rutinas() {
  const { user } = useAuth();
  const routines = useRoutines();

  return (
    <Layout>
      <PageHeader
        eyebrow="Planificación"
        title="Rutinas"
        description="Armá sesiones reutilizables y cargalas luego desde Registrar."
        action={
          <button
            className="primary-button"
            onClick={routines.formOpen ? routines.closeForm : routines.openCreate}
          >
            {routines.formOpen ? <X size={18} /> : <Plus size={18} />}
            {routines.formOpen ? "Cancelar" : "Crear rutina"}
          </button>
        }
      />
      <ErrorNotice message={routines.error} />
      <SuccessNotice message={routines.success} />
      <div className="list-toolbar">
        <label className="search-field">
          <Search size={17} />
          <input
            value={routines.search}
            onChange={(event) => routines.setSearch(event.target.value)}
            placeholder="Buscar rutina"
            aria-label="Buscar rutina"
          />
        </label>
        <SortSelect options={SORT_OPTIONS} value={routines.sortValue} onChange={routines.setSort} />
        <ExportMenu
          table="rutinas"
          title="Rutinas"
          columns={EXPORT_COLUMNS}
          filtersLabel={describeFilters([["Búsqueda", routines.query]])}
          fetchRows={(scope) => getRoutines(scope === "all" ? {} : routines.filterParams)}
        />
      </div>
      {routines.formOpen && (
        <RoutineForm
          form={routines.form}
          onFormChange={routines.setForm}
          lines={routines.lines}
          onLinesChange={routines.setLines}
          exercises={routines.exercises}
          editing={routines.editing}
          saving={routines.saving}
          isGlobal={routines.editingRoutine?.userId === null}
          onSubmit={routines.submitRoutine}
          onCancel={routines.closeForm}
        />
      )}
      {routines.loading ? (
        <LoadingState message="Cargando rutinas..." />
      ) : (
        <RoutineList
          routines={routines.routines}
          user={user}
          expandedId={routines.expandedId}
          onToggle={routines.toggleRoutine}
          onEdit={routines.openEdit}
          onDelete={routines.removeRoutine}
        />
      )}
      <Pagination
        page={routines.pagination.page}
        totalPages={routines.pagination.totalPages}
        total={routines.pagination.total}
        onPageChange={routines.setPage}
      />
    </Layout>
  );
}

export default Rutinas;
