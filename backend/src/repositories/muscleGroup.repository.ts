import { Op, Sequelize, WhereOptions } from 'sequelize';
import { MuscleGroup } from '../models';

export interface MuscleGroupCreateData {
  nombre: string;
  userId?: number | null;
}

function visibleWhere(userId: number): WhereOptions {
  return { [Op.or]: [{ userId: null }, { userId }] };
}

export function findMuscleGroups(userId: number) {
  return MuscleGroup.findAll({ where: visibleWhere(userId) });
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
