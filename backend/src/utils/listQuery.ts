import { Includeable, Model, ModelStatic, Op, Order, OrderItem, WhereOptions } from 'sequelize';

/**
 * Paginación y orden de los listados.
 *
 * Todos los GET de listado aceptan:
 *   ?page=&limit=   página (desde 1) y tamaño (1 a 100)
 *   ?sort=&order=   campo permitido para ese recurso y dirección (asc | desc)
 *
 * Con page o limit la respuesta incluye `pagination`. Sin ninguno de los dos se
 * devuelve el listado completo (lo usan los selectores de los formularios y la
 * exportación "Todo"), siempre ordenado.
 */
export type SortDirection = 'asc' | 'desc';

export interface ListQuery {
  page?: number | string;
  limit?: number | string;
  sort?: string;
  order?: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Cómo ordenar por cada campo permitido: devuelve los OrderItem de Sequelize. */
export type SortFields = Record<string, (direction: 'ASC' | 'DESC') => OrderItem[]>;

export interface SortSpec {
  fields: SortFields;
  defaultSort: string;
  defaultOrder: SortDirection;
}

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

export function isPaginated(query: ListQuery): boolean {
  return query.page !== undefined || query.limit !== undefined;
}

export function resolvePage(query: ListQuery, defaultLimit = DEFAULT_PAGE_SIZE) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(query.limit) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export function buildPagination(total: number, page: number, limit: number): Pagination {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

/**
 * Orden pedido (o el por defecto) más el id como desempate, para que la paginación sea
 * estable: dos registros con el mismo valor nunca cambian de página entre pedidos.
 */
export function resolveOrder(query: ListQuery, spec: SortSpec, idColumn = 'id'): Order {
  const sort = query.sort && spec.fields[query.sort] ? query.sort : spec.defaultSort;
  const direction = (query.order === 'asc' || query.order === 'desc' ? query.order : spec.defaultOrder) === 'asc'
    ? 'ASC'
    : 'DESC';
  return [...spec.fields[sort](direction), [idColumn, direction]];
}

interface FindListOptions {
  where: WhereOptions;
  order: Order;
  include?: Includeable[];
  /** Orden de las asociaciones incluidas (por ejemplo, las líneas de una rutina). */
  includeOrder?: OrderItem[];
}

/**
 * Busca un listado completo o una página.
 *
 * La página se resuelve en dos pasos: primero se cuentan y paginan solo los ids, sin
 * includes, para que los JOIN no alteren el total ni el corte de la página; después se
 * traen esos registros con sus asociaciones, en el mismo orden.
 */
export async function findList<M extends Model>(
  model: ModelStatic<M>,
  options: FindListOptions,
  query: ListQuery,
  defaultLimit = DEFAULT_PAGE_SIZE
): Promise<{ rows: M[]; pagination?: Pagination }> {
  const fullOrder = [...(options.order as OrderItem[]), ...(options.includeOrder ?? [])];

  if (!isPaginated(query)) {
    const rows = await model.findAll({ where: options.where, include: options.include, order: fullOrder });
    return { rows };
  }

  const { page, limit, offset } = resolvePage(query, defaultLimit);
  const { count, rows: idRows } = await model.findAndCountAll({
    where: options.where,
    attributes: ['id'],
    order: options.order,
    limit,
    offset
  });
  const ids = idRows.map((row) => row.get('id'));
  const rows = ids.length === 0
    ? []
    : await model.findAll({
      where: { id: { [Op.in]: ids } } as WhereOptions,
      include: options.include,
      order: fullOrder
    });

  return { rows, pagination: buildPagination(count, page, limit) };
}
