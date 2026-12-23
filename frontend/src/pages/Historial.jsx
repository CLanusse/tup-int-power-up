import { CalendarRange, ListPlus, Search } from "lucide-react";
import { Link } from "react-router-dom";
import ExportMenu from "../components/Common/ExportMenu";
import Pagination from "../components/Common/Pagination";
import SortSelect from "../components/Common/SortSelect";
import ErrorNotice from "../components/Feedback/ErrorNotice";
import LoadingState from "../components/Feedback/LoadingState";
import Layout from "../components/Layout/Layout";
import PageHeader from "../components/PageHeader/PageHeader";
import WorkoutList from "../components/Workouts/WorkoutList";
import { useWorkoutHistory } from "../hooks/useWorkoutHistory";
import { formatDateTime } from "../utils/dateUtils";
import { describeFilters } from "../utils/exportUtils";
import "../styles/app.css";

function volume(workout) {
  return (workout.series || []).reduce(
    (total, set) => total + Number(set.repeticiones || 0) * Number(set.peso || 0),
    0,
  );
}

const SORT_OPTIONS = [
  { value: "timestamp:desc", label: "Más recientes" },
  { value: "timestamp:asc", label: "Más antiguos" },
  { value: "nombre:asc", label: "Nombre (A-Z)" },
  { value: "nombre:desc", label: "Nombre (Z-A)" },
];

const EXPORT_COLUMNS = [
  { header: "Fecha", value: (workout) => formatDateTime(workout.timestamp) },
  { header: "Entrenamiento", value: (workout) => workout.nombre },
  { header: "Rutina", value: (workout) => workout.workoutTemplate?.nombre || "" },
  { header: "Grupo", value: (workout) => workout.grupoMuscularEtiqueta || "" },
  { header: "Series", value: (workout) => workout.series?.length ?? 0 },
  { header: "Volumen (kg)", value: volume },
];

function Historial() {
  const history = useWorkoutHistory();
  const hasFilters = Boolean(history.from || history.to || history.search);

  return (
    <Layout>
      <PageHeader
        eyebrow="Actividad"
        title="Historial de entrenamientos"
        description="Consultá, filtrá y abrí cualquier sesión registrada."
        action={
          <Link className="primary-button" to="/actividad">
            <ListPlus size={18} /> Registrar
          </Link>
        }
      />
      <ErrorNotice message={history.error} />

      <section className="filter-panel history-filters" aria-label="Filtros del historial">
        <label className="search-field history-search">
          <Search size={17} />
          <input
            value={history.search}
            onChange={(event) => history.setSearch(event.target.value)}
            placeholder="Buscar entrenamiento"
            aria-label="Buscar entrenamiento"
          />
        </label>
        <label>
          <CalendarRange size={16} /> Desde
          <input
            type="date"
            value={history.from}
            max={history.to || undefined}
            onChange={(event) => history.setFrom(event.target.value)}
          />
        </label>
        <label>
          <CalendarRange size={16} /> Hasta
          <input
            type="date"
            value={history.to}
            min={history.from || undefined}
            onChange={(event) => history.setTo(event.target.value)}
          />
        </label>
        <SortSelect options={SORT_OPTIONS} value={history.sortValue} onChange={history.setSort} />
        {hasFilters && (
          <button className="ghost-button" onClick={history.clearFilters}>
            Limpiar filtros
          </button>
        )}
        <ExportMenu
          table="historial"
          title="Historial de entrenamientos"
          columns={EXPORT_COLUMNS}
          filtersLabel={describeFilters([
            ["Búsqueda", history.query],
            ["Desde", history.from],
            ["Hasta", history.to],
          ])}
          fetchRows={history.fetchForExport}
        />
      </section>

      {history.loading ? (
        <LoadingState message="Cargando historial..." />
      ) : (
        <WorkoutList
          workouts={history.workouts}
          title={hasFilters ? "Resultados del período" : "Todas las sesiones"}
          eyebrow="Historial"
          onDelete={history.removeWorkout}
          footer={<span className="muted">{history.pagination.total} sesiones</span>}
        />
      )}

      <Pagination
        page={history.pagination.page}
        totalPages={history.pagination.totalPages}
        total={history.pagination.total}
        onPageChange={history.setPage}
      />
    </Layout>
  );
}

export default Historial;
