import { AuthUser } from '../types/auth.types';
import { ScheduledWorkoutRequestBody } from '../types/scheduledWorkout.types';
import { AppError } from '../utils/AppError';
import { parseOptionalDate } from '../utils/dates';
import { assertCanModify, canReadResource, isGlobalResource } from '../utils/permissions';
import { findProgramWeekWithProgram } from '../repositories/programWeek.repository';
import {
  createScheduledWorkout,
  deleteScheduledWorkout,
  findScheduledWorkoutById,
  findScheduledWorkoutByOrder,
  findScheduledWorkoutsByProgramWeekId,
  findScheduledWorkoutWithProgram,
  updateScheduledWorkout
} from '../repositories/scheduledWorkout.repository';
import { findWorkoutTemplateById } from '../repositories/workoutTemplate.repository';

const RESOURCE_LABEL = 'un programa';

interface ProgramOwner {
  userId: number | null;
}

function optionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  return value?.trim() || null;
}

function getProgramOwner(programWeek: { get(key: string): unknown }): ProgramOwner | undefined {
  return programWeek.get('trainingProgram') as ProgramOwner | undefined;
}

async function ensureProgramWeekVisible(programWeekId: number, user: AuthUser) {
  const programWeek = await findProgramWeekWithProgram(programWeekId);
  const trainingProgram = programWeek ? getProgramOwner(programWeek) : undefined;

  if (!programWeek || !trainingProgram || !canReadResource(trainingProgram.userId, user.id)) {
    throw new AppError('Semana de programa no encontrada', 404);
  }

  return { programWeek, trainingProgram };
}

async function ensureProgramWeekModifiable(programWeekId: number, user: AuthUser) {
  const result = await ensureProgramWeekVisible(programWeekId, user);
  assertCanModify(result.trainingProgram.userId, user, RESOURCE_LABEL);
  return result;
}

/** Un programa global solo puede referenciar rutinas globales. */
async function ensureWorkoutTemplateUsable(workoutTemplateId: number, user: AuthUser, programIsGlobal: boolean) {
  const workoutTemplate = await findWorkoutTemplateById(workoutTemplateId, user.id);

  if (!workoutTemplate) {
    throw new AppError('Plantilla de entrenamiento no encontrada', 404);
  }

  if (programIsGlobal && !isGlobalResource(workoutTemplate.userId)) {
    throw new AppError('Un programa global solo puede usar rutinas globales', 400);
  }

  return workoutTemplate;
}

async function ensureOrderAvailable(programWeekId: number, orden: number, excludeId?: number) {
  const existing = await findScheduledWorkoutByOrder(programWeekId, orden);

  if (existing && existing.id !== excludeId) {
    throw new AppError(`Ya existe una sesion con el orden ${orden} en esta semana`, 409);
  }
}

async function ensureScheduledWorkoutExists(id: number) {
  const scheduledWorkout = await findScheduledWorkoutWithProgram(id);

  if (!scheduledWorkout) {
    throw new AppError('Entrenamiento programado no encontrado', 404);
  }

  return scheduledWorkout;
}

export async function listScheduledWorkouts(programWeekId: number, user: AuthUser) {
  await ensureProgramWeekVisible(programWeekId, user);
  const scheduledWorkouts = await findScheduledWorkoutsByProgramWeekId(programWeekId);
  return { scheduledWorkouts };
}

export async function getScheduledWorkoutById(id: number, user: AuthUser) {
  const scheduledWorkout = await ensureScheduledWorkoutExists(id);
  await ensureProgramWeekVisible(scheduledWorkout.programWeekId, user);
  return { scheduledWorkout: await findScheduledWorkoutById(id) };
}

export async function createScheduledWorkoutService(data: ScheduledWorkoutRequestBody, user: AuthUser) {
  const { trainingProgram } = await ensureProgramWeekModifiable(data.programWeekId, user);
  await ensureWorkoutTemplateUsable(data.workoutTemplateId, user, isGlobalResource(trainingProgram.userId));
  await ensureOrderAvailable(data.programWeekId, data.orden);

  const scheduledWorkout = await createScheduledWorkout({
    programWeekId: data.programWeekId,
    workoutTemplateId: data.workoutTemplateId,
    nombre: data.nombre.trim(),
    diaSemana: data.diaSemana ?? null,
    fechaProgramada: parseOptionalDate(data.fechaProgramada, 'fechaProgramada') ?? null,
    orden: data.orden,
    notas: optionalText(data.notas) ?? null
  });

  return {
    message: 'Entrenamiento programado creado exitosamente',
    scheduledWorkout
  };
}

export async function updateScheduledWorkoutService(id: number, data: ScheduledWorkoutRequestBody, user: AuthUser) {
  const scheduledWorkout = await ensureScheduledWorkoutExists(id);
  let { trainingProgram } = await ensureProgramWeekModifiable(scheduledWorkout.programWeekId, user);

  const targetWeekId = data.programWeekId ?? scheduledWorkout.programWeekId;

  if (targetWeekId !== scheduledWorkout.programWeekId) {
    ({ trainingProgram } = await ensureProgramWeekModifiable(targetWeekId, user));
  }

  if (data.workoutTemplateId !== undefined) {
    await ensureWorkoutTemplateUsable(data.workoutTemplateId, user, isGlobalResource(trainingProgram.userId));
  }

  await ensureOrderAvailable(targetWeekId, data.orden ?? scheduledWorkout.orden, id);

  const updated = await updateScheduledWorkout(scheduledWorkout, {
    programWeekId: data.programWeekId,
    workoutTemplateId: data.workoutTemplateId,
    nombre: data.nombre?.trim(),
    diaSemana: data.diaSemana !== undefined ? data.diaSemana : undefined,
    fechaProgramada: parseOptionalDate(data.fechaProgramada, 'fechaProgramada'),
    orden: data.orden,
    notas: optionalText(data.notas)
  });

  return {
    message: 'Entrenamiento programado actualizado exitosamente',
    scheduledWorkout: updated
  };
}

export async function deleteScheduledWorkoutService(id: number, user: AuthUser) {
  const scheduledWorkout = await ensureScheduledWorkoutExists(id);
  await ensureProgramWeekModifiable(scheduledWorkout.programWeekId, user);
  await deleteScheduledWorkout(scheduledWorkout);
  return { message: 'Entrenamiento programado eliminado exitosamente' };
}
