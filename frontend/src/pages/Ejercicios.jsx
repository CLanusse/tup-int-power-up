import { Plus, X } from "lucide-react";
import ExportMenu from "../components/Common/ExportMenu";
import Pagination from "../components/Common/Pagination";
import ExerciseFilters from "../components/Exercises/ExerciseFilters";
import ExerciseForm from "../components/Exercises/ExerciseForm";
import ExerciseList from "../components/Exercises/ExerciseList";
import MuscleGroupManager from "../components/Exercises/MuscleGroupManager";
import ErrorNotice from "../components/Feedback/ErrorNotice";
import LoadingState from "../components/Feedback/LoadingState";
import SuccessNotice from "../components/Feedback/SuccessNotice";
import Layout from "../components/Layout/Layout";
import PageHeader from "../components/PageHeader/PageHeader";
import { useAuth } from "../context/useAuth";
import { useExercises } from "../hooks/useExercises";
import { getExercises } from "../services/exerciseService";
import { describeFilters } from "../utils/exportUtils";

const EXPORT_COLUMNS = [
  { header: "Nombre", value: (exercise) => exercise.nombre },
  {
    header: "Grupos musculares",
    value: (exercise) => (exercise.muscleGroups || []).map((group) => group.nombre).join(", "),
  },
  { header: "Dificultad", value: (exercise) => exercise.dificultad || "" },
  { header: "Tipo", value: (exercise) => (exercise.userId === null ? "Global" : "Personal") },
  { header: "Descripción", value: (exercise) => exercise.descripcion || "" },
];
import "../styles/app.css";

function Ejercicios() {
  const { user, isAdmin } = useAuth();
  const catalog = useExercises();

  return (
    <Layout>
      <PageHeader
        eyebrow="Biblioteca"
        title="Ejercicios"
        description={
          isAdmin
            ? "Administrá el catálogo global de PowerUp y tus ejercicios personales."
            : "Usá los ejercicios de PowerUp y administrá los que creaste."
        }
        action={
          <button
            className="primary-button"
            onClick={catalog.formOpen ? catalog.closeForm : catalog.openCreate}
          >
            {catalog.formOpen ? <X size={18} /> : <Plus size={18} />}
            {catalog.formOpen ? "Cancelar" : "Nuevo ejercicio"}
          </button>
        }
      />
      <ErrorNotice message={catalog.error} />
      <SuccessNotice message={catalog.success} />
      {catalog.formOpen && (
        <ExerciseForm
          form={catalog.form}
          groups={catalog.groups}
          editing={catalog.editing}
          onChange={catalog.setForm}
          onSubmit={catalog.submitExercise}
          onCancel={catalog.closeForm}
        />
      )}
      <div className="catalog-layout">
        <section className="content-section">
          <ExerciseFilters
            search={catalog.search}
            difficulty={catalog.difficulty}
            groupId={catalog.groupId}
            groups={catalog.groups}
            sortValue={catalog.sortValue}
            onSortChange={catalog.setSort}
            onSearchChange={catalog.setSearch}
            onDifficultyChange={catalog.setDifficulty}
            onGroupChange={catalog.setGroupId}
          />
          {catalog.loading ? (
            <LoadingState message="Cargando ejercicios..." />
          ) : (
            <>
              <div className="list-toolbar result-toolbar">
                <p className="muted result-count">{catalog.totalExercises} ejercicios</p>
                <ExportMenu
                  table="ejercicios"
                  title="Ejercicios"
                  columns={EXPORT_COLUMNS}
                  filtersLabel={describeFilters([
                    ["Búsqueda", catalog.filters.q],
                    ["Dificultad", catalog.difficulty],
                    [
                      "Grupo",
                      catalog.groups.find((group) => String(group.id) === catalog.groupId)?.nombre,
                    ],
                  ])}
                  fetchRows={(scope) => getExercises(scope === "all" ? {} : catalog.filters)}
                />
              </div>
              <ExerciseList
                exercises={catalog.exercises}
                user={user}
                selectedId={catalog.selectedId}
                onSelect={catalog.setSelectedId}
                onEdit={catalog.openEdit}
                onDelete={catalog.removeExercise}
              />
              <Pagination
                page={catalog.pagination.page}
                totalPages={catalog.pagination.totalPages}
                total={catalog.pagination.total}
                onPageChange={catalog.setPage}
              />
            </>
          )}
        </section>
        <MuscleGroupManager
          groups={catalog.groupPage.items}
          pagination={catalog.groupPage.pagination}
          list={catalog.groupList}
          onCreate={catalog.addGroup}
          onRename={catalog.renameGroup}
          onDelete={catalog.removeGroup}
        />
      </div>
    </Layout>
  );
}

export default Ejercicios;
