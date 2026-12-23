import { sequelize } from '../models';
import { ExerciseRequestBody } from '../types/exercise.types';
import { AuthUser } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { ListQuery } from '../utils/listQuery';
import { assertCanModify, isGlobalResource, resolveOwnerId } from '../utils/permissions';
import {
  countExerciseUsage,
  createExercise as createExerciseRepo,
  deleteExercise as deleteExerciseRepo,
  findExerciseById,
  ExerciseFilters,
  findExercises,
  updateExercise as updateExerciseRepo
} from '../repositories/exercise.repository';
import { replaceExerciseMuscleGroups } from '../repositories/exerciseMuscleGroup.repository';
import { findMuscleGroupById, findVisibleMuscleGroupsByIds } from '../repositories/muscleGroup.repository';

const RESOURCE_LABEL = 'un ejercicio';

/**
 * Verifica que los grupos musculares existan y sean visibles.
 * Un ejercicio global solo puede asociarse a grupos globales: si no, otros
 * usuarios verían referencias a grupos que no pueden consultar.
 */
async function validateMuscleGroups(
  muscleGroupIds: number[] | undefined,
  user: AuthUser,
  exerciseIsGlobal: boolean
): Promise<number[] | undefined> {
  if (muscleGroupIds === undefined) {
    return undefined;
  }

  const uniqueIds = Array.from(new Set(muscleGroupIds));
  const muscleGroups = await findVisibleMuscleGroupsByIds(user.id, uniqueIds);

  if (muscleGroups.length !== uniqueIds.length) {
    const found = new Set(muscleGroups.map((group) => group.id));
    const missing = uniqueIds.find((id) => !found.has(id));
    throw new AppError(`Grupo muscular ${missing} no encontrado`, 400);
  }

  if (exerciseIsGlobal && muscleGroups.some((group) => !isGlobalResource(group.userId))) {
    throw new AppError('Un ejercicio global solo puede usar grupos musculares globales', 400);
  }

  return uniqueIds;
}

async function getVisibleExercise(id: number, user: AuthUser) {
  const exercise = await findExerciseById(id, user.id);

  if (!exercise) {
    throw new AppError('Ejercicio no encontrado', 404);
  }

  return exercise;
}

/** Listado con búsqueda (?q=) y filtros por dificultad y grupo muscular. */
export async function listExercises(user: AuthUser, filters: ExerciseFilters = {}, query: ListQuery = {}) {
  if (filters.muscleGroupId !== undefined) {
    const muscleGroup = await findMuscleGroupById(filters.muscleGroupId, user.id);

    if (!muscleGroup) {
      throw new AppError('Grupo muscular no encontrado', 404);
    }
  }

  const { rows: exercises, pagination } = await findExercises(user.id, filters, query);
  return pagination ? { exercises, pagination } : { exercises };
}

export async function getExerciseById(id: number, user: AuthUser) {
  const exercise = await getVisibleExercise(id, user);
  return { exercise };
}

export async function createExercise(data: ExerciseRequestBody, user: AuthUser) {
  const ownerId = resolveOwnerId(user, data.global);
  const muscleGroupIds = await validateMuscleGroups(data.muscleGroupIds, user, ownerId === null);

  const exerciseId = await sequelize.transaction(async (transaction) => {
    const exercise = await createExerciseRepo(
      {
        nombre: data.nombre.trim(),
        descripcion: data.descripcion?.trim() || null,
        userId: ownerId,
        dificultad: data.dificultad || null,
        imagen: data.imagen?.trim() || null
      },
      transaction
    );

    if (muscleGroupIds !== undefined) {
      await replaceExerciseMuscleGroups(exercise.id, muscleGroupIds, transaction);
    }

    return exercise.id;
  });

  return {
    message: 'Ejercicio creado exitosamente',
    exercise: await findExerciseById(exerciseId, user.id)
  };
}

export async function updateExercise(id: number, data: ExerciseRequestBody, user: AuthUser) {
  const exercise = await getVisibleExercise(id, user);
  assertCanModify(exercise.userId, user, RESOURCE_LABEL);

  const muscleGroupIds = await validateMuscleGroups(
    data.muscleGroupIds,
    user,
    isGlobalResource(exercise.userId)
  );

  await sequelize.transaction(async (transaction) => {
    await updateExerciseRepo(
      exercise,
      {
        nombre: data.nombre?.trim(),
        descripcion: data.descripcion !== undefined ? data.descripcion?.trim() || null : undefined,
        dificultad: data.dificultad !== undefined ? data.dificultad || null : undefined,
        imagen: data.imagen !== undefined ? data.imagen?.trim() || null : undefined
      },
      transaction
    );

    if (muscleGroupIds !== undefined) {
      await replaceExerciseMuscleGroups(id, muscleGroupIds, transaction);
    }
  });

  return {
    message: 'Ejercicio actualizado exitosamente',
    exercise: await findExerciseById(id, user.id)
  };
}

export async function deleteExercise(id: number, user: AuthUser) {
  const exercise = await getVisibleExercise(id, user);
  assertCanModify(exercise.userId, user, RESOURCE_LABEL);

  const usage = await countExerciseUsage(id);

  if (usage.workoutSets > 0) {
    throw new AppError(
      `No se puede eliminar: el ejercicio tiene ${usage.workoutSets} series registradas en entrenamientos`,
      409
    );
  }

  if (usage.workoutTemplates > 0) {
    throw new AppError(
      `No se puede eliminar: el ejercicio forma parte de ${usage.workoutTemplates} rutina(s). Quitalo de las rutinas primero`,
      409
    );
  }

  await deleteExerciseRepo(exercise);

  return { message: 'Ejercicio eliminado exitosamente' };
}
