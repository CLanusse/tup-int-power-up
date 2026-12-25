import { useCallback, useMemo, useState } from "react";
import { useDebounce } from "./useDebounce";

export const LIST_PAGE_SIZE = 10;

/**
 * Estado de un listado: búsqueda (retrasada 300 ms), orden y página. Todo viaja al
 * backend como parámetros: ?q=&sort=&order=&page=&limit=.
 *
 * defaultSort: "campo:dirección", por ejemplo "nombre:asc".
 * Cambiar la búsqueda (cuando termina el debounce) o el orden vuelve a la página 1.
 */
export function useListQuery(defaultSort, pageSize = LIST_PAGE_SIZE) {
  const [search, setSearch] = useState("");
  const [sortValue, setSortValue] = useState(defaultSort);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search);
  const q = debouncedSearch.trim();
  const [sort, order] = sortValue.split(":");

  // La página vuelve a 1 cuando cambia el texto ya retrasado, no al tipear: así, desde la
  // página 2, buscar dispara una sola consulta (página 1 con el texto nuevo) y no una
  // antes con el texto viejo. Se ajusta en el mismo render, antes de pedir nada.
  const [pageQuery, setPageQuery] = useState(q);
  if (pageQuery !== q) {
    setPageQuery(q);
    setPage(1);
  }

  const setSort = useCallback((value) => {
    setSortValue(value);
    setPage(1);
  }, []);

  const resetPage = useCallback(() => setPage(1), []);

  // Para exportar: mismos filtros y orden, sin paginar (el backend devuelve todo).
  const filterParams = useMemo(() => ({ q, sort, order }), [q, sort, order]);
  const params = useMemo(
    () => ({ ...filterParams, page, limit: pageSize }),
    [filterParams, page, pageSize],
  );

  return {
    search,
    setSearch,
    q,
    sortValue,
    setSort,
    page,
    setPage,
    resetPage,
    params,
    filterParams,
  };
}
