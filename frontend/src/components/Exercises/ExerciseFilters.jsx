import { Search } from "lucide-react";
import SortSelect from "../Common/SortSelect";

const SORT_OPTIONS = [
  { value: "nombre:asc", label: "Nombre (A-Z)" },
  { value: "nombre:desc", label: "Nombre (Z-A)" },
  { value: "dificultad:asc", label: "Dificultad: de menor a mayor" },
  { value: "dificultad:desc", label: "Dificultad: de mayor a menor" },
  { value: "createdAt:desc", label: "Más recientes" },
];

function ExerciseFilters({
  search,
  difficulty,
  groupId,
  groups,
  sortValue,
  onSortChange,
  onSearchChange,
  onDifficultyChange,
  onGroupChange,
}) {
  return (
    <div className="filter-bar">
      <label className="search-field">
        <Search size={17} />
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Buscar ejercicio"
        />
      </label>
      <select
        aria-label="Filtrar dificultad"
        value={difficulty}
        onChange={(event) => onDifficultyChange(event.target.value)}
      >
        <option value="">Todas las dificultades</option>
        <option value="principiante">Principiante</option>
        <option value="intermedio">Intermedio</option>
        <option value="avanzado">Avanzado</option>
      </select>
      <select
        aria-label="Filtrar grupo muscular"
        value={groupId}
        onChange={(event) => onGroupChange(event.target.value)}
      >
        <option value="">Todos los grupos</option>
        {groups.map((group) => (
          <option key={group.id} value={group.id}>
            {group.nombre}
          </option>
        ))}
      </select>
      <SortSelect options={SORT_OPTIONS} value={sortValue} onChange={onSortChange} />
    </div>
  );
}

export default ExerciseFilters;
