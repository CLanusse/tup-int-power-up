import { useCallback, useEffect, useState } from "react";
import { deleteWorkout, getWorkouts } from "../services/workoutService";
import { toApiDateRange } from "../utils/dateUtils";
import { fetchAllPages } from "../utils/exportUtils";
import { useDebounce } from "./useDebounce";

export const HISTORY_PAGE_SIZE = 10;

export function buildRange(from, to) {
  if (!from && !to) return {};
  const range = toApiDateRange(from || "1970-01-01", to || "2999-12-31");
  return { from: from ? range.from : undefined, to: to ? range.to : undefined };
}

export function useWorkoutHistory() {
  const [workouts, setWorkouts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [sortValue, setSortValue] = useState("timestamp:desc");
  const [sort, order] = sortValue.split(":");
  const debouncedSearch = useDebounce(search);
  const query = debouncedSearch.trim();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    getWorkouts({ q: query, sort, order, page, limit: HISTORY_PAGE_SIZE, ...buildRange(from, to) })
      .then((data) => {
        if (!active) return;
        setWorkouts(data.workouts);
        setPagination(data.pagination);
        setError("");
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
  }, [query, sort, order, page, from, to, reloadKey]);

  // Cada cambio de página o filtro dispara una nueva carga.
  const changePage = useCallback((value) => {
    setLoading(true);
    setPage(value);
  }, []);

  // Cambiar un filtro vuelve a la primera página.
  const changeFrom = useCallback((value) => {
    setLoading(true);
    setFrom(value);
    setPage(1);
  }, []);

  // La búsqueda viaja al backend con el texto retrasado 300 ms y vuelve a la página 1.
  const changeSearch = useCallback((value) => {
    setSearch(value);
    setPage(1);
  }, []);

  // Cambiar el orden vuelve a la página 1.
  const changeSort = useCallback((value) => {
    setLoading(true);
    setSortValue(value);
    setPage(1);
  }, []);

  const changeTo = useCallback((value) => {
    setLoading(true);
    setTo(value);
    setPage(1);
  }, []);

  function clearFilters() {
    setLoading(true);
    setFrom("");
    setTo("");
    setSearch("");
    setPage(1);
  }

  /** Para exportar: todas las páginas, con los filtros activos o sin ninguno. */
  function fetchForExport(scope) {
    const params =
      scope === "all" ? { sort, order } : { q: query, sort, order, ...buildRange(from, to) };
    return fetchAllPages((pageNumber, limit) =>
      getWorkouts({ ...params, page: pageNumber, limit }).then((data) => ({
        items: data.workouts,
        totalPages: data.pagination.totalPages,
      })),
    );
  }

  async function removeWorkout(workout) {
    if (!window.confirm(`¿Eliminar el entrenamiento "${workout.nombre}"?`)) return;

    try {
      await deleteWorkout(workout.id);
      // Si era el único de la página, se vuelve a la anterior.
      setLoading(true);
      if (workouts.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        setReloadKey((key) => key + 1);
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return {
    sortValue,
    setSort: changeSort,
    search,
    setSearch: changeSearch,
    query,
    fetchForExport,
    workouts,
    pagination,
    page,
    setPage: changePage,
    from,
    setFrom: changeFrom,
    to,
    setTo: changeTo,
    clearFilters,
    loading,
    error,
    removeWorkout,
  };
}
