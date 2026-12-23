import { ArrowDownUp } from "lucide-react";

/**
 * Selector de orden de un listado. options: [{ value: "nombre:asc", label: "Nombre (A-Z)" }].
 */
function SortSelect({ options, value, onChange }) {
  return (
    <label className="sort-select">
      <ArrowDownUp size={16} aria-hidden="true" />
      <select aria-label="Ordenar" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default SortSelect;
