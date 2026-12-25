import { Plus, Search, X } from "lucide-react";
import ExportMenu from "../components/Common/ExportMenu";
import Pagination from "../components/Common/Pagination";
import SortSelect from "../components/Common/SortSelect";
import ErrorNotice from "../components/Feedback/ErrorNotice";
import Layout from "../components/Layout/Layout";
import PageHeader from "../components/PageHeader/PageHeader";
import ProgramWeekForm from "../components/Planning/ProgramWeekForm";
import ScheduledWorkoutForm from "../components/Planning/ScheduledWorkoutForm";
import TrainingPlanWorkspace from "../components/Planning/TrainingPlanWorkspace";
import TrainingProgramForm from "../components/Planning/TrainingProgramForm";
import { useAuth } from "../context/useAuth";
import { useTrainingPlans } from "../hooks/useTrainingPlans";
import { getTrainingPrograms } from "../services/planningService";
import { formatDateOnly } from "../utils/dateUtils";
import { describeFilters } from "../utils/exportUtils";

const ESTADOS = { activo: "Activo", pausado: "Pausado", finalizado: "Finalizado" };

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Más recientes" },
  { value: "nombre:asc", label: "Nombre (A-Z)" },
  { value: "nombre:desc", label: "Nombre (Z-A)" },
  { value: "estado:asc", label: "Estado" },
  { value: "fechaInicio:desc", label: "Inicio: más nuevo" },
  { value: "fechaInicio:asc", label: "Inicio: más antiguo" },
];

const EXPORT_COLUMNS = [
  { header: "Nombre", value: (program) => program.nombre },
  { header: "Tipo", value: (program) => (program.userId === null ? "Global" : "Personal") },
  { header: "Estado", value: (program) => ESTADOS[program.estado] || program.estado || "" },
  {
    header: "Inicio",
    value: (program) => (program.fechaInicio ? formatDateOnly(program.fechaInicio) : ""),
  },
  { header: "Fin", value: (program) => (program.fechaFin ? formatDateOnly(program.fechaFin) : "") },
  { header: "Objetivo", value: (program) => program.objetivo || "" },
];
import "../styles/app.css";

function Planes() {
  const { user } = useAuth();
  const planning = useTrainingPlans();

  return (
    <Layout>
      <PageHeader
        eyebrow="Planificación"
        title="Planes de entrenamiento"
        description="Organizá rutinas por semanas y adaptá cada sesión a tu calendario."
        action={
          <button
            className="primary-button"
            onClick={planning.programFormOpen ? planning.closeEditors : planning.openCreateProgram}
          >
            {planning.programFormOpen ? <X size={18} /> : <Plus size={18} />}
            {planning.programFormOpen ? "Cancelar" : "Crear plan"}
          </button>
        }
      />

      <ErrorNotice message={planning.error} />

      <div className="list-toolbar">
        <label className="search-field">
          <Search size={17} />
          <input
            value={planning.search}
            onChange={(event) => planning.setSearch(event.target.value)}
            placeholder="Buscar plan"
            aria-label="Buscar plan"
          />
        </label>
        <select
          aria-label="Filtrar estado"
          value={planning.estado}
          onChange={(event) => planning.setEstado(event.target.value)}
        >
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <SortSelect options={SORT_OPTIONS} value={planning.sortValue} onChange={planning.setSort} />
        <ExportMenu
          table="planes"
          title="Planes de entrenamiento"
          columns={EXPORT_COLUMNS}
          filtersLabel={describeFilters([
            ["Búsqueda", planning.filters.q],
            ["Estado", ESTADOS[planning.estado]],
          ])}
          fetchRows={(scope) => getTrainingPrograms(scope === "all" ? {} : planning.filters)}
        />
      </div>

      {planning.programFormOpen && (
        <TrainingProgramForm
          form={planning.programForm}
          onChange={planning.setProgramForm}
          editing={planning.editingProgram}
          onSubmit={planning.submitProgram}
          onCancel={planning.closeEditors}
        />
      )}

      {planning.weekFormOpen && (
        <ProgramWeekForm
          form={planning.weekForm}
          onChange={planning.setWeekForm}
          editing={planning.editingWeek}
          onSubmit={planning.submitWeek}
          onCancel={planning.closeEditors}
        />
      )}

      {planning.scheduledFormOpen && (
        <ScheduledWorkoutForm
          form={planning.scheduledForm}
          onChange={planning.setScheduledForm}
          routines={planning.routines}
          editing={planning.editingScheduledWorkout}
          onSubmit={planning.submitScheduledWorkout}
          onCancel={planning.closeEditors}
        />
      )}

      <TrainingPlanWorkspace
        programs={planning.programs}
        selectedProgram={planning.selectedProgram}
        user={user}
        adherence={planning.adherence}
        adherenceBySession={planning.adherenceBySession}
        loading={planning.loading}
        onSelectProgram={planning.selectProgram}
        onEditProgram={planning.openEditProgram}
        onDeleteProgram={planning.removeProgram}
        onAddWeek={planning.openCreateWeek}
        onEditWeek={planning.openEditWeek}
        onDeleteWeek={planning.removeWeek}
        onAddScheduledWorkout={planning.openCreateScheduledWorkout}
        onEditScheduledWorkout={planning.openEditScheduledWorkout}
        onDeleteScheduledWorkout={planning.removeScheduledWorkout}
      />
      <Pagination
        page={planning.pagination.page}
        totalPages={planning.pagination.totalPages}
        total={planning.pagination.total}
        onPageChange={planning.setPage}
      />
    </Layout>
  );
}

export default Planes;
