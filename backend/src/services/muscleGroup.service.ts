import { AuthUser } from '../types/auth.types';
import { MuscleGroupRequestBody } from '../types/muscleGroup.types';
import { AppError } from '../utils/AppError';
import { ListQuery } from '../utils/listQuery';
import { assertCanModify, isGlobalResource, resolveOwnerId } from '../utils/permissions';
import {
  createMuscleGroup as createMuscleGroupRepo,
  deleteMuscleGroup as deleteMuscleGroupRepo,
  findMuscleGroupById,
  findMuscleGroupByName,
  findMuscleGroups,
  updateMuscleGroup as updateMuscleGroupRepo
} from '../repositories/muscleGroup.repository';

const RESOURCE_LABEL = 'un grupo muscular';

/**
 * Evita nombres duplicados visibles para el usuario:
 * - un grupo personal no puede repetir un grupo global ni otro propio;
 * - un grupo global no puede repetir otro global.
 */
async function ensureUniqueName(nombre: string, ownerId: number | null, excludeId?: number) {
  const duplicated = await findMuscleGroupByName(
    nombre,
    { includeGlobal: true, userId: ownerId },
    excludeId
  );

  if (duplicated) {
    throw new AppError(`Ya existe un grupo muscular llamado "${duplicated.nombre}"`, 409);
  }
}

async function getVisibleMuscleGroup(id: number, user: AuthUser) {
  const muscleGroup = await findMuscleGroupById(id, user.id);

  if (!muscleGroup) {
    throw new AppError('Grupo muscular no encontrado', 404);
  }

  return muscleGroup;
}

export async function listMuscleGroups(user: AuthUser, query: ListQuery & { q?: string } = {}) {
  const { rows: muscleGroups, pagination } = await findMuscleGroups(user.id, query);
  return pagination ? { muscleGroups, pagination } : { muscleGroups };
}

export async function getMuscleGroupById(id: number, user: AuthUser) {
  const muscleGroup = await getVisibleMuscleGroup(id, user);
  return { muscleGroup };
}

export async function createMuscleGroup(data: MuscleGroupRequestBody, user: AuthUser) {
  const ownerId = resolveOwnerId(user, data.global);
  const nombre = data.nombre.trim();
  await ensureUniqueName(nombre, ownerId);

  const muscleGroup = await createMuscleGroupRepo({ nombre, userId: ownerId });

  return {
    message: 'Grupo muscular creado exitosamente',
    muscleGroup
  };
}

export async function updateMuscleGroup(id: number, data: MuscleGroupRequestBody, user: AuthUser) {
  const muscleGroup = await getVisibleMuscleGroup(id, user);
  assertCanModify(muscleGroup.userId, user, RESOURCE_LABEL);

  if (data.nombre !== undefined) {
    const ownerId = isGlobalResource(muscleGroup.userId) ? null : muscleGroup.userId;
    await ensureUniqueName(data.nombre, ownerId, id);
  }

  const updated = await updateMuscleGroupRepo(muscleGroup, { nombre: data.nombre?.trim() });

  return {
    message: 'Grupo muscular actualizado exitosamente',
    muscleGroup: updated
  };
}

export async function deleteMuscleGroup(id: number, user: AuthUser) {
  const muscleGroup = await getVisibleMuscleGroup(id, user);
  assertCanModify(muscleGroup.userId, user, RESOURCE_LABEL);

  // La relación con ejercicios se elimina en cascada; los ejercicios se conservan.
  await deleteMuscleGroupRepo(muscleGroup);

  return { message: 'Grupo muscular eliminado exitosamente' };
}
