import { AuthUser } from '../types/auth.types';
import { ProgramWeekRequestBody } from '../types/programWeek.types';
import { AppError } from '../utils/AppError';
import { assertCanModify } from '../utils/permissions';
import { findTrainingProgramById } from '../repositories/trainingProgram.repository';
import {
  createProgramWeek,
  deleteProgramWeek,
  findProgramWeekById,
  findProgramWeekByNumber,
  findProgramWeeksByTrainingProgramId,
  findProgramWeekWithProgram,
  updateProgramWeek
} from '../repositories/programWeek.repository';

const RESOURCE_LABEL = 'un programa';

function optionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  return value?.trim() || null;
}

async function ensureTrainingProgramVisible(trainingProgramId: number, user: AuthUser) {
  const trainingProgram = await findTrainingProgramById(trainingProgramId, user.id);

  if (!trainingProgram) {
    throw new AppError('Programa de entrenamiento no encontrado', 404);
  }

  return trainingProgram;
}

async function ensureTrainingProgramModifiable(trainingProgramId: number, user: AuthUser) {
  const trainingProgram = await ensureTrainingProgramVisible(trainingProgramId, user);
  assertCanModify(trainingProgram.userId, user, RESOURCE_LABEL);
  return trainingProgram;
}

async function ensureProgramWeekExists(id: number) {
  const programWeek = await findProgramWeekWithProgram(id);

  if (!programWeek) {
    throw new AppError('Semana de programa no encontrada', 404);
  }

  return programWeek;
}

async function ensureWeekNumberAvailable(trainingProgramId: number, numeroSemana: number, excludeId?: number) {
  const existing = await findProgramWeekByNumber(trainingProgramId, numeroSemana);

  if (existing && existing.id !== excludeId) {
    throw new AppError(`Ya existe la semana ${numeroSemana} en este programa`, 409);
  }
}

export async function listProgramWeeks(trainingProgramId: number, user: AuthUser) {
  await ensureTrainingProgramVisible(trainingProgramId, user);
  const programWeeks = await findProgramWeeksByTrainingProgramId(trainingProgramId);
  return { programWeeks };
}

export async function getProgramWeekById(id: number, user: AuthUser) {
  const programWeek = await ensureProgramWeekExists(id);
  await ensureTrainingProgramVisible(programWeek.trainingProgramId, user);
  return { programWeek: await findProgramWeekById(id) };
}

export async function createProgramWeekService(data: ProgramWeekRequestBody, user: AuthUser) {
  await ensureTrainingProgramModifiable(data.trainingProgramId, user);
  await ensureWeekNumberAvailable(data.trainingProgramId, data.numeroSemana);

  const programWeek = await createProgramWeek({
    trainingProgramId: data.trainingProgramId,
    numeroSemana: data.numeroSemana,
    nombre: optionalText(data.nombre) ?? null,
    objetivo: optionalText(data.objetivo) ?? null,
    notas: optionalText(data.notas) ?? null,
    esDescarga: data.esDescarga ?? false
  });

  return {
    message: 'Semana de programa creada exitosamente',
    programWeek
  };
}

export async function updateProgramWeekService(id: number, data: ProgramWeekRequestBody, user: AuthUser) {
  const programWeek = await ensureProgramWeekExists(id);
  await ensureTrainingProgramModifiable(programWeek.trainingProgramId, user);

  const targetProgramId = data.trainingProgramId ?? programWeek.trainingProgramId;

  if (targetProgramId !== programWeek.trainingProgramId) {
    await ensureTrainingProgramModifiable(targetProgramId, user);
  }

  await ensureWeekNumberAvailable(targetProgramId, data.numeroSemana ?? programWeek.numeroSemana, id);

  const updated = await updateProgramWeek(programWeek, {
    trainingProgramId: data.trainingProgramId,
    numeroSemana: data.numeroSemana,
    nombre: optionalText(data.nombre),
    objetivo: optionalText(data.objetivo),
    notas: optionalText(data.notas),
    esDescarga: data.esDescarga
  });

  return {
    message: 'Semana de programa actualizada exitosamente',
    programWeek: updated
  };
}

export async function deleteProgramWeekService(id: number, user: AuthUser) {
  const programWeek = await ensureProgramWeekExists(id);
  await ensureTrainingProgramModifiable(programWeek.trainingProgramId, user);
  await deleteProgramWeek(programWeek);
  return { message: 'Semana de programa eliminada exitosamente' };
}
