import { sequelize } from '../models';
import { AuthUser } from '../types/auth.types';
import { WorkoutTemplateExerciseInput, WorkoutTemplateRequestBody } from '../types/workoutTemplate.types';
import { AppError } from '../utils/AppError';
import { ListQuery } from '../utils/listQuery';
import { assertCanModify, isGlobalResource, resolveOwnerId } from '../utils/permissions';
import { findVisibleExercisesByIds } from '../repositories/exercise.repository';
import {
  countScheduledWorkoutsUsingTemplate,
  createWorkoutTemplate as createWorkoutTemplateRepo,
  deleteWorkoutTemplate as deleteWorkoutTemplateRepo,
  findWorkoutTemplateById,
  findWorkoutTemplates,
  replaceWorkoutTemplateExercises,
  updateWorkoutTemplate as updateWorkoutTemplateRepo
} from '../repositories/workoutTemplate.repository';

const RESOURCE_LABEL = 'una rutina';

function optionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  return value?.trim() || null;
}

/**
 * Valida los ejercicios planificados y los normaliza con su orden.
 * Una rutina global solo puede usar ejercicios globales.
 */
export async function normalizeTemplateExercises(
  ejercicios: WorkoutTemplateExerciseInput[] | undefined,
  user: AuthUser,
  templateIsGlobal: boolean
) {
  if (ejercicios === undefined) {
    return undefined;
  }

  const exerciseIds = Array.from(new Set(ejercicios.map((line) => line.exerciseId)));
  const exercises = await findVisibleExercisesByIds(user.id, exerciseIds);

  if (exercises.length !== exerciseIds.length) {
    throw new AppError('Uno o mas ejercicios de la rutina no existen o no estan disponibles', 400);
  }

  if (templateIsGlobal && exercises.some((exercise) => !isGlobalResource(exercise.userId))) {
    throw new AppError('Una rutina global solo puede incluir ejercicios globales', 400);
  }

  return ejercicios.map((line, index) => ({
    exerciseId: line.exerciseId,
    orden: index + 1,
    repeticiones: line.repeticiones,
    peso: line.peso ?? null,
    rirObjetivo: line.rirObjetivo ?? null,
    rpeObjetivo: line.rpeObjetivo ?? null
  }));
}

async function getVisibleTemplate(id: number, user: AuthUser) {
  const workoutTemplate = await findWorkoutTemplateById(id, user.id);

  if (!workoutTemplate) {
    throw new AppError('Plantilla de entrenamiento no encontrada', 404);
  }

  return workoutTemplate;
}

async function findWithExercises(id: number, user: AuthUser) {
  return findWorkoutTemplateById(id, user.id, { withExercises: true });
}

export async function listWorkoutTemplates(user: AuthUser, q?: string, query: ListQuery = {}) {
  const { rows: workoutTemplates, pagination } = await findWorkoutTemplates(user.id, q, query);
  return pagination ? { workoutTemplates, pagination } : { workoutTemplates };
}

export async function getWorkoutTemplateById(id: number, user: AuthUser) {
  await getVisibleTemplate(id, user);
  return { workoutTemplate: await findWithExercises(id, user) };
}

export async function createWorkoutTemplate(data: WorkoutTemplateRequestBody, user: AuthUser) {
  const ownerId = resolveOwnerId(user, data.global);
  const lines = await normalizeTemplateExercises(data.ejercicios, user, ownerId === null);

  const workoutTemplateId = await sequelize.transaction(async (transaction) => {
    const workoutTemplate = await createWorkoutTemplateRepo(
      {
        nombre: data.nombre.trim(),
        descripcion: optionalText(data.descripcion) ?? null,
        tipo: optionalText(data.tipo) ?? null,
        userId: ownerId,
        grupoMuscularEtiqueta: optionalText(data.grupoMuscularEtiqueta) ?? null,
        dificultad: optionalText(data.dificultad) ?? null,
        tiempoEstimado: data.tiempoEstimado ?? null
      },
      transaction
    );

    if (lines) {
      await replaceWorkoutTemplateExercises(workoutTemplate.id, lines, transaction);
    }

    return workoutTemplate.id;
  });

  return {
    message: 'Plantilla de entrenamiento creada exitosamente',
    workoutTemplate: await findWithExercises(workoutTemplateId, user)
  };
}

export async function updateWorkoutTemplate(id: number, data: WorkoutTemplateRequestBody, user: AuthUser) {
  const workoutTemplate = await getVisibleTemplate(id, user);
  assertCanModify(workoutTemplate.userId, user, RESOURCE_LABEL);

  const lines = await normalizeTemplateExercises(
    data.ejercicios,
    user,
    isGlobalResource(workoutTemplate.userId)
  );

  await sequelize.transaction(async (transaction) => {
    await updateWorkoutTemplateRepo(
      workoutTemplate,
      {
        nombre: data.nombre?.trim(),
        descripcion: optionalText(data.descripcion),
        tipo: optionalText(data.tipo),
        grupoMuscularEtiqueta: optionalText(data.grupoMuscularEtiqueta),
        dificultad: optionalText(data.dificultad),
        tiempoEstimado: data.tiempoEstimado
      },
      transaction
    );

    if (lines) {
      await replaceWorkoutTemplateExercises(id, lines, transaction);
    }
  });

  return {
    message: 'Plantilla de entrenamiento actualizada exitosamente',
    workoutTemplate: await findWithExercises(id, user)
  };
}

export async function deleteWorkoutTemplate(id: number, user: AuthUser) {
  const workoutTemplate = await getVisibleTemplate(id, user);
  assertCanModify(workoutTemplate.userId, user, RESOURCE_LABEL);

  const scheduledCount = await countScheduledWorkoutsUsingTemplate(id);

  if (scheduledCount > 0) {
    throw new AppError(
      `No se puede eliminar: la rutina esta programada en ${scheduledCount} sesion(es) de planes. Quitala de los planes primero`,
      409
    );
  }

  // Los entrenamientos realizados con esta rutina se conservan (workoutTemplateId pasa a null).
  await deleteWorkoutTemplateRepo(workoutTemplate);

  return { message: 'Plantilla de entrenamiento eliminada exitosamente' };
}
