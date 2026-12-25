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
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // La página vuelve a 1 cuando cambia el texto ya retrasado (no al tipear): una sola
  // consulta por búsqueda, también desde otra página.
  const [pageQuery, setPageQuery] = useState(query);
  if (pageQuery !== query) {
    setPageQuery(query);
    setPage(1);
  }

  // "Cargando" mientras la última consulta pedida no respondió. Se deriva de los
  // parámetros: nunca queda encendido sin una consulta en curso.
  const requestKey = JSON.stringify([query, sort, order, page, from, to, reloadKey]);
  const [loadedKey, setLoadedKey] = useState(null);
  const loading = loadedKey !== requestKey;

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
        if (active) setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [query, sort, order, page, from, to, reloadKey, requestKey]);

  // Cambiar una fecha o el orden vuelve a la primera página. La búsqueda viaja con el
  // texto retrasado 300 ms (setSearch) y vuelve a la página 1 cuando ese texto cambia.
  const changeFrom = useCallback((value) => {
    setFrom(value);
    setPage(1);
  }, []);

  const changeSort = useCallback((value) => {
    setSortValue(value);
    setPage(1);
  }, []);

  const changeTo = useCallback((value) => {
    setTo(value);
    setPage(1);
  }, []);

  function clearFilters() {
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
    setSearch,
    query,
    fetchForExport,
    workouts,
    pagination,
    page,
    setPage,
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
