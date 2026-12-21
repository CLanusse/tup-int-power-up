import { Op, Transaction, WhereOptions } from 'sequelize';
import { Exercise, ScheduledWorkout, WorkoutTemplate, WorkoutTemplateExercise } from '../models';
import { WorkoutTemplateExerciseCreateData } from './workoutTemplateExercise.repository';

export interface WorkoutTemplateCreateData {
  nombre: string;
  descripcion?: string | null;
  tipo?: string | null;
  grupoMuscularEtiqueta?: string | null;
  dificultad?: string | null;
  tiempoEstimado?: number | null;
  userId?: number | null;
}

function visibleWhere(userId: number): WhereOptions {
  return { [Op.or]: [{ userId: null }, { userId }] };
}

const exercisesInclude = {
  model: WorkoutTemplateExercise,
  as: 'workoutTemplateExercises',
  include: [{ model: Exercise, as: 'exercise' }]
};

/** Lista las rutinas visibles con los ejercicios en el orden de cada rutina. */
export function findWorkoutTemplates(userId: number) {
  return WorkoutTemplate.findAll({
    where: visibleWhere(userId),
    include: [exercisesInclude],
    order: [[{ model: WorkoutTemplateExercise, as: 'workoutTemplateExercises' }, 'orden', 'ASC']]
  });
}

/** Busca una rutina visible para el usuario, opcionalmente con sus ejercicios. */
export function findWorkoutTemplateById(
  id: number,
  userId: number,
  options: { withExercises?: boolean; transaction?: Transaction } = {}
) {
  return WorkoutTemplate.findOne({
    where: { id, ...visibleWhere(userId) },
    include: options.withExercises ? [exercisesInclude] : [],
    order: options.withExercises
      ? [[{ model: WorkoutTemplateExercise, as: 'workoutTemplateExercises' }, 'orden', 'ASC']]
      : undefined,
    transaction: options.transaction
  });
}

export function createWorkoutTemplate(data: WorkoutTemplateCreateData, transaction?: Transaction) {
  return WorkoutTemplate.create(data, { transaction });
}

export function updateWorkoutTemplate(
  workoutTemplate: WorkoutTemplate,
  data: Partial<WorkoutTemplateCreateData>,
  transaction?: Transaction
) {
  return workoutTemplate.update(data, { transaction });
}

export async function replaceWorkoutTemplateExercises(
  workoutTemplateId: number,
  lines: Omit<WorkoutTemplateExerciseCreateData, 'workoutTemplateId'>[],
  transaction: Transaction
) {
  await WorkoutTemplateExercise.destroy({ where: { workoutTemplateId }, transaction });

  if (lines.length === 0) {
    return;
  }

  await WorkoutTemplateExercise.bulkCreate(
    lines.map((line) => ({ ...line, workoutTemplateId })),
    { transaction, validate: true }
  );
}

export async function deleteWorkoutTemplate(workoutTemplate: WorkoutTemplate) {
  await workoutTemplate.destroy();
}

export function countScheduledWorkoutsUsingTemplate(workoutTemplateId: number) {
  return ScheduledWorkout.count({ where: { workoutTemplateId } });
}
