import { countExercisesByIdsForUser } from '../repositories/exercise.repository';
import { findScheduledWorkoutWithProgram } from '../repositories/scheduledWorkout.repository';
import {
  createWorkoutForUser,
  deleteWorkout,
  findWorkoutByIdForUser,
  findWorkoutsPageByUser,
  updateWorkoutForUser,
  WORKOUT_SORT
} from '../repositories/workout.repository';
import { findWorkoutTemplateById } from '../repositories/workoutTemplate.repository';
import { CreateWorkoutBody, ListWorkoutsQuery, UpdateWorkoutBody, WorkoutSetInput } from '../types/workout.types';
import { assertDateOrder, parseOptionalDate } from '../utils/dates';
import { canReadResource } from '../utils/permissions';
import { AppError } from '../utils/AppError';
import { resolveOrder } from '../utils/listQuery';
import { getUniquePositiveIntegerIds } from '../utils/validateIds';

async function validarEjerciciosDeSeries(
  userId: number,
  series: WorkoutSetInput[] | undefined
): Promise<void> {
  if (series === undefined) {
    return;
  }

  if (!Array.isArray(series)) {
    throw new AppError('series debe ser un arreglo', 400);
  }

  const exerciseIds = getUniquePositiveIntegerIds(
    series.map((serie) => serie.exerciseId),
    'series.exerciseId'
  );

  if (exerciseIds.length === 0) {
    return;
  }

  const existingCount = await countExercisesByIdsForUser(userId, exerciseIds);

  if (existingCount !== exerciseIds.length) {
    throw new AppError('Una o mas series usan ejercicios inexistentes o de otro usuario', 400);
  }

  for (const serie of series) {
    if (serie.rir !== undefined && serie.rir !== null && (!Number.isInteger(serie.rir) || serie.rir < 0 || serie.rir > 10)) {
      throw new AppError('series.rir debe ser un entero entre 0 y 10', 400);
    }

    if (serie.rpe !== undefined && serie.rpe !== null && (serie.rpe < 1 || serie.rpe > 10)) {
      throw new AppError('series.rpe debe estar entre 1 y 10', 400);
    }
  }
}

function validarIdOpcional(id: number | null | undefined, fieldName: string): void {
  if (id === undefined || id === null) {
    return;
  }

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`${fieldName} debe ser un numero entero positivo`, 400);
  }
}

async function validarPlantilla(workoutTemplateId: number | null | undefined, userId: number): Promise<void> {
  validarIdOpcional(workoutTemplateId, 'workoutTemplateId');

  if (workoutTemplateId === undefined || workoutTemplateId === null) {
    return;
  }

  const workoutTemplate = await findWorkoutTemplateById(workoutTemplateId, userId);

  if (!workoutTemplate) {
    throw new AppError('Plantilla de entrenamiento no encontrada', 404);
  }
}

async function normalizarPlanificacionWorkout<T extends CreateWorkoutBody | UpdateWorkoutBody>(
  userId: number,
  data: T
): Promise<T> {
  validarIdOpcional(data.scheduledWorkoutId, 'scheduledWorkoutId');
  validarIdOpcional(data.workoutTemplateId, 'workoutTemplateId');

  if (data.scheduledWorkoutId !== undefined && data.scheduledWorkoutId !== null) {
    const scheduledWorkout = await findScheduledWorkoutWithProgram(data.scheduledWorkoutId);

    if (!scheduledWorkout) {
      throw new AppError('Entrenamiento programado no encontrado', 404);
    }

    const programWeek = scheduledWorkout.get('programWeek') as { trainingProgram?: { userId: number | null } } | undefined;
    const trainingProgram = programWeek?.trainingProgram;

    if (!trainingProgram || !canReadResource(trainingProgram.userId, userId)) {
      throw new AppError('Entrenamiento programado no encontrado', 404);
    }

    if (data.workoutTemplateId !== undefined && data.workoutTemplateId !== null && data.workoutTemplateId !== scheduledWorkout.workoutTemplateId) {
      throw new AppError('El workoutTemplateId debe coincidir con el entrenamiento programado', 400);
    }

    return {
      ...data,
      workoutTemplateId: scheduledWorkout.workoutTemplateId
    };
  }

  await validarPlantilla(data.workoutTemplateId, userId);
  return data;
}

const DEFAULT_PAGE_SIZE = 20;
// Tolerancia para diferencias de reloj entre cliente y servidor.
const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

function validarFechaRealizada(timestamp: string | undefined): void {
  if (!timestamp) {
    return;
  }

  if (new Date(timestamp).getTime() > Date.now() + FUTURE_TOLERANCE_MS) {
    throw new AppError('No se puede registrar un entrenamiento con fecha futura', 400);
  }
}

export async function getWorkouts(userId: number, query: ListWorkoutsQuery = {}) {
  const page = query.page ?? 1;
  const limit = query.limit ?? DEFAULT_PAGE_SIZE;
  const from = parseOptionalDate(query.from, 'from') ?? undefined;
  const to = parseOptionalDate(query.to, 'to') ?? undefined;
  assertDateOrder(from, to, 'from no puede ser posterior a to');

  const { total, workouts } = await findWorkoutsPageByUser(userId, {
    order: resolveOrder(query, WORKOUT_SORT),
    q: query.q,
    from,
    to,
    limit,
    offset: (page - 1) * limit
  });

  return {
    workouts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getWorkout(userId: number, id: number) {
  const workout = await findWorkoutByIdForUser(id, userId);

  if (!workout) {
    throw new AppError('Entrenamiento no encontrado', 404);
  }

  return workout;
}

export async function createWorkoutService(userId: number, data: CreateWorkoutBody) {
  if (!data.nombre) {
    throw new AppError('El nombre del entrenamiento es obligatorio', 400);
  }

  validarFechaRealizada(data.timestamp);
  await validarEjerciciosDeSeries(userId, data.series);
  const workoutData = await normalizarPlanificacionWorkout(userId, data);

  return createWorkoutForUser(userId, workoutData);
}

export async function updateWorkoutService(userId: number, id: number, data: UpdateWorkoutBody) {
  const workout = await getWorkout(userId, id);
  validarFechaRealizada(data.timestamp);
  await validarEjerciciosDeSeries(userId, data.series);
  const workoutData = await normalizarPlanificacionWorkout(userId, data);
  return updateWorkoutForUser(workout, userId, workoutData);
}

export async function deleteWorkoutService(userId: number, id: number) {
  const workout = await getWorkout(userId, id);
  await deleteWorkout(workout);
}
