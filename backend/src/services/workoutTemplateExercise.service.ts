import { AuthUser } from '../types/auth.types';
import { WorkoutTemplateExerciseRequestBody } from '../types/workoutTemplateExercise.types';
import { AppError } from '../utils/AppError';
import { assertCanModify, isGlobalResource } from '../utils/permissions';
import {
  createWorkoutTemplateExercise,
  deleteWorkoutTemplateExercise,
  findWorkoutTemplateExerciseById,
  findWorkoutTemplateExercisesByWorkoutTemplateId,
  updateWorkoutTemplateExercise
} from '../repositories/workoutTemplateExercise.repository';
import { findExerciseById } from '../repositories/exercise.repository';
import { findWorkoutTemplateById } from '../repositories/workoutTemplate.repository';

const RESOURCE_LABEL = 'una rutina';

async function ensureWorkoutTemplateVisible(workoutTemplateId: number, user: AuthUser) {
  const workoutTemplate = await findWorkoutTemplateById(workoutTemplateId, user.id);

  if (!workoutTemplate) {
    throw new AppError('Plantilla de entrenamiento no encontrada', 404);
  }

  return workoutTemplate;
}

async function ensureWorkoutTemplateModifiable(workoutTemplateId: number, user: AuthUser) {
  const workoutTemplate = await ensureWorkoutTemplateVisible(workoutTemplateId, user);
  assertCanModify(workoutTemplate.userId, user, RESOURCE_LABEL);
  return workoutTemplate;
}

async function ensureExerciseUsable(exerciseId: number, user: AuthUser, templateIsGlobal: boolean) {
  const exercise = await findExerciseById(exerciseId, user.id);

  if (!exercise) {
    throw new AppError('Ejercicio no encontrado', 404);
  }

  if (templateIsGlobal && !isGlobalResource(exercise.userId)) {
    throw new AppError('Una rutina global solo puede incluir ejercicios globales', 400);
  }

  return exercise;
}

async function ensureLineExists(id: number) {
  const workoutTemplateExercise = await findWorkoutTemplateExerciseById(id);

  if (!workoutTemplateExercise) {
    throw new AppError('Ejercicio de plantilla no encontrado', 404);
  }

  return workoutTemplateExercise;
}

export async function listWorkoutTemplateExercises(workoutTemplateId: number, user: AuthUser) {
  await ensureWorkoutTemplateVisible(workoutTemplateId, user);
  const workoutTemplateExercises = await findWorkoutTemplateExercisesByWorkoutTemplateId(workoutTemplateId);
  return { workoutTemplateExercises };
}

export async function getWorkoutTemplateExerciseById(id: number, user: AuthUser) {
  const workoutTemplateExercise = await ensureLineExists(id);
  await ensureWorkoutTemplateVisible(workoutTemplateExercise.workoutTemplateId, user);
  return { workoutTemplateExercise };
}

export async function createWorkoutTemplateExerciseService(data: WorkoutTemplateExerciseRequestBody, user: AuthUser) {
  const workoutTemplate = await ensureWorkoutTemplateModifiable(data.workoutTemplateId, user);
  await ensureExerciseUsable(data.exerciseId, user, isGlobalResource(workoutTemplate.userId));

  const workoutTemplateExercise = await createWorkoutTemplateExercise({
    workoutTemplateId: data.workoutTemplateId,
    exerciseId: data.exerciseId,
    orden: data.orden,
    repeticiones: data.repeticiones,
    peso: data.peso ?? null,
    rirObjetivo: data.rirObjetivo ?? null,
    rpeObjetivo: data.rpeObjetivo ?? null
  });

  return {
    message: 'Ejercicio de plantilla creado exitosamente',
    workoutTemplateExercise
  };
}

export async function updateWorkoutTemplateExerciseService(
  id: number,
  data: WorkoutTemplateExerciseRequestBody,
  user: AuthUser
) {
  const line = await ensureLineExists(id);
  let workoutTemplate = await ensureWorkoutTemplateModifiable(line.workoutTemplateId, user);

  if (data.workoutTemplateId !== undefined && data.workoutTemplateId !== line.workoutTemplateId) {
    workoutTemplate = await ensureWorkoutTemplateModifiable(data.workoutTemplateId, user);
  }

  if (data.exerciseId !== undefined) {
    await ensureExerciseUsable(data.exerciseId, user, isGlobalResource(workoutTemplate.userId));
  }

  const workoutTemplateExercise = await updateWorkoutTemplateExercise(line, {
    workoutTemplateId: data.workoutTemplateId,
    exerciseId: data.exerciseId,
    orden: data.orden,
    repeticiones: data.repeticiones,
    peso: data.peso,
    rirObjetivo: data.rirObjetivo,
    rpeObjetivo: data.rpeObjetivo
  });

  return {
    message: 'Ejercicio de plantilla actualizado exitosamente',
    workoutTemplateExercise
  };
}

export async function deleteWorkoutTemplateExerciseService(id: number, user: AuthUser) {
  const line = await ensureLineExists(id);
  await ensureWorkoutTemplateModifiable(line.workoutTemplateId, user);
  await deleteWorkoutTemplateExercise(line);

  return { message: 'Ejercicio de plantilla eliminado exitosamente' };
}
