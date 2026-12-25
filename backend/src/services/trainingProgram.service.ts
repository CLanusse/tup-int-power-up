import { AuthUser } from '../types/auth.types';
import { TrainingProgramRequestBody } from '../types/trainingProgram.types';
import { AppError } from '../utils/AppError';
import { ListQuery } from '../utils/listQuery';
import { assertDateOrder, parseOptionalDate } from '../utils/dates';
import { assertCanModify, resolveOwnerId } from '../utils/permissions';
import {
  createTrainingProgram as createTrainingProgramRepo,
  deleteTrainingProgram as deleteTrainingProgramRepo,
  findTrainingProgramById,
  findTrainingPrograms,
  updateTrainingProgram as updateTrainingProgramRepo,
  TrainingProgramFilters
} from '../repositories/trainingProgram.repository';

const RESOURCE_LABEL = 'un programa';
const DATE_ORDER_MESSAGE = 'La fecha de finalizacion no puede ser anterior a la fecha de inicio';

function optionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  return value?.trim() || null;
}

async function getVisibleProgram(id: number, user: AuthUser) {
  const trainingProgram = await findTrainingProgramById(id, user.id);

  if (!trainingProgram) {
    throw new AppError('Programa de entrenamiento no encontrado', 404);
  }

  return trainingProgram;
}

export async function listTrainingPrograms(user: AuthUser, filters: TrainingProgramFilters = {}, query: ListQuery = {}) {
  const { rows: trainingPrograms, pagination } = await findTrainingPrograms(user.id, filters, query);
  return pagination ? { trainingPrograms, pagination } : { trainingPrograms };
}

export async function getTrainingProgramById(id: number, user: AuthUser) {
  const trainingProgram = await getVisibleProgram(id, user);
  return { trainingProgram };
}

export async function createTrainingProgram(data: TrainingProgramRequestBody, user: AuthUser) {
  const ownerId = resolveOwnerId(user, data.global);
  const fechaInicio = parseOptionalDate(data.fechaInicio, 'fechaInicio') ?? null;
  const fechaFin = parseOptionalDate(data.fechaFin, 'fechaFin') ?? null;
  assertDateOrder(fechaInicio, fechaFin, DATE_ORDER_MESSAGE);

  const trainingProgram = await createTrainingProgramRepo({
    nombre: data.nombre.trim(),
    descripcion: optionalText(data.descripcion) ?? null,
    objetivo: optionalText(data.objetivo) ?? null,
    userId: ownerId,
    fechaInicio,
    fechaFin,
    estado: optionalText(data.estado) ?? 'activo'
  });

  return {
    message: 'Programa de entrenamiento creado exitosamente',
    trainingProgram
  };
}

export async function updateTrainingProgram(id: number, data: TrainingProgramRequestBody, user: AuthUser) {
  const trainingProgram = await getVisibleProgram(id, user);
  assertCanModify(trainingProgram.userId, user, RESOURCE_LABEL);

  const fechaInicio = parseOptionalDate(data.fechaInicio, 'fechaInicio');
  const fechaFin = parseOptionalDate(data.fechaFin, 'fechaFin');
  assertDateOrder(
    fechaInicio === undefined ? trainingProgram.fechaInicio : fechaInicio,
    fechaFin === undefined ? trainingProgram.fechaFin : fechaFin,
    DATE_ORDER_MESSAGE
  );

  const updated = await updateTrainingProgramRepo(trainingProgram, {
    nombre: data.nombre?.trim(),
    descripcion: optionalText(data.descripcion),
    objetivo: optionalText(data.objetivo),
    fechaInicio,
    fechaFin,
    estado: data.estado !== undefined ? optionalText(data.estado) ?? 'activo' : undefined
  });

  return {
    message: 'Programa de entrenamiento actualizado exitosamente',
    trainingProgram: updated
  };
}

export async function deleteTrainingProgram(id: number, user: AuthUser) {
  const trainingProgram = await getVisibleProgram(id, user);
  assertCanModify(trainingProgram.userId, user, RESOURCE_LABEL);

  // Semanas y sesiones se eliminan en cascada; los entrenamientos realizados se conservan.
  await deleteTrainingProgramRepo(trainingProgram);

  return { message: 'Programa de entrenamiento eliminado exitosamente' };
}
