import { Op, Transaction, WhereOptions } from 'sequelize';
import { Exercise, ScheduledWorkout, WorkoutTemplate, WorkoutTemplateExercise } from '../models';
import { WorkoutTemplateExerciseCreateData } from './workoutTemplateExercise.repository';
import { buildSearchWhere } from '../utils/search';
import { ListQuery, SortSpec, findList, resolveOrder } from '../utils/listQuery';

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

export const WORKOUT_TEMPLATE_SORT: SortSpec = {
  fields: {
    nombre: (direction) => [['nombre', direction]],
    tiempoEstimado: (direction) => [['tiempoEstimado', direction]],
    createdAt: (direction) => [['createdAt', direction]]
  },
  defaultSort: 'createdAt',
  defaultOrder: 'desc'
};

/** Rutinas visibles, con búsqueda por nombre (?q=), orden y paginación opcional. */
export function findWorkoutTemplates(userId: number, q?: string, query: ListQuery = {}) {
  const search = buildSearchWhere(['WorkoutTemplate.nombre'], q);

  return findList(
    WorkoutTemplate,
    {
      where: search ? { [Op.and]: [visibleWhere(userId), search] } : visibleWhere(userId),
      include: [exercisesInclude],
      order: resolveOrder(query, WORKOUT_TEMPLATE_SORT),
      includeOrder: [[{ model: WorkoutTemplateExercise, as: 'workoutTemplateExercises' }, 'orden', 'ASC']]
    },
    query
  );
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
