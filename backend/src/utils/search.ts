import { Op, WhereOptions, col, fn, where } from 'sequelize';

/**
 * Búsqueda de los listados: el texto puede aparecer en cualquier parte de las columnas
 * indicadas, sin distinguir mayúsculas ni acentos ("biceps" encuentra "Bíceps").
 * Usa la extensión unaccent de PostgreSQL (migración 20261204010000-enable-unaccent).
 *
 * columns: nombres de columna tal como los arma Sequelize; con includes conviene
 * calificarlos con el modelo ("User.nombre").
 */
export function normalizeSearch(q: unknown): string | undefined {
  if (typeof q !== 'string') {
    return undefined;
  }

  const text = q.trim();
  return text ? text.slice(0, 100) : undefined;
}

/** Escapa los comodines de LIKE para que "%" o "_" se busquen como texto. */
export function escapeLike(text: string): string {
  return text.replace(/[\%_]/g, (char) => `\${char}`);
}

export function buildSearchWhere(columns: string[], q?: string): WhereOptions | undefined {
  const text = normalizeSearch(q);

  if (!text) {
    return undefined;
  }

  const pattern = `%${escapeLike(text)}%`;

  return {
    [Op.or]: columns.map((column) => where(fn('unaccent', col(column)), Op.iLike, fn('unaccent', pattern)))
  };
}
