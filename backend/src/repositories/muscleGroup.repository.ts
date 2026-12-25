import { Op, Sequelize, WhereOptions } from 'sequelize';
import { MuscleGroup } from '../models';
import { ListQuery, SortSpec, findList, resolveOrder } from '../utils/listQuery';
import { buildSearchWhere } from '../utils/search';

export interface MuscleGroupCreateData {
  nombre: string;
  userId?: number | null;
}

function visibleWhere(userId: number): WhereOptions {
  return { [Op.or]: [{ userId: null }, { userId }] };
}

export const MUSCLE_GROUP_SORT: SortSpec = {
  fields: {
    nombre: (direction) => [['nombre', direction]],
    createdAt: (direction) => [['createdAt', direction]]
  },
  defaultSort: 'nombre',
  defaultOrder: 'asc'
};

/** Grupos visibles, con búsqueda por nombre (?q=), orden y paginación opcional. */
export function findMuscleGroups(userId: number, query: ListQuery & { q?: string } = {}) {
  const search = buildSearchWhere(['MuscleGroup.nombre'], query.q);

  return findList(
    MuscleGroup,
    {
      where: search ? { [Op.and]: [visibleWhere(userId), search] } : visibleWhere(userId),
      order: resolveOrder(query, MUSCLE_GROUP_SORT)
    },
    query
  );
}

export function findMuscleGroupById(id: number, userId: number) {
  return MuscleGroup.findOne({
    where: { id, ...visibleWhere(userId) }
  });
}

export function findVisibleMuscleGroupsByIds(userId: number, ids: number[]) {
  if (ids.length === 0) {
    return Promise.resolve([]);
  }

  return MuscleGroup.findAll({
    where: { id: { [Op.in]: ids }, ...visibleWhere(userId) }
  });
}

/**
 * Busca un grupo con el mismo nombre (sin distinguir mayúsculas) dentro de los
 * ámbitos indicados: el catálogo global y/o los grupos personales de un usuario.
 */
export function findMuscleGroupByName(
  nombre: string,
  scope: { includeGlobal: boolean; userId?: number | null },
  excludeId?: number
) {
  const owners: WhereOptions[] = [];

  if (scope.includeGlobal) {
    owners.push({ userId: null });
  }

  if (scope.userId) {
    owners.push({ userId: scope.userId });
  }

  return MuscleGroup.findOne({
    where: {
      [Op.and]: [
        Sequelize.where(Sequelize.fn('lower', Sequelize.col('nombre')), nombre.trim().toLowerCase()),
        { [Op.or]: owners },
        ...(excludeId ? [{ id: { [Op.ne]: excludeId } }] : [])
      ]
    }
  });
}

export function createMuscleGroup(data: MuscleGroupCreateData) {
  return MuscleGroup.create(data);
}

export function updateMuscleGroup(muscleGroup: MuscleGroup, data: Partial<MuscleGroupCreateData>) {
  return muscleGroup.update(data);
}

export async function deleteMuscleGroup(muscleGroup: MuscleGroup) {
  await muscleGroup.destroy();
}
