import { Op, Transaction, WhereOptions, literal } from 'sequelize';
import { Exercise, MuscleGroup, WorkoutSet, WorkoutTemplateExercise } from '../models';
import { ExerciseDifficulty } from '../models/Exercise';

export interface ExerciseFilters {
  muscleGroupId?: number;
}

export interface ExerciseCreateData {
  nombre: string;
  descripcion?: string | null;
  dificultad?: ExerciseDifficulty | null;
  imagen?: string | null;
  userId?: number | null;
}

function visibleWhere(userId: number): WhereOptions {
  return { [Op.or]: [{ userId: null }, { userId }] };
}

const muscleGroupsInclude = {
  model: MuscleGroup,
  as: 'muscleGroups',
  through: { attributes: [] }
};

/**
 * El filtro por grupo usa una subconsulta para conservar todos los grupos del ejercicio.
 */
export function findExercises(userId: number, filters: ExerciseFilters = {}) {
  const conditions: WhereOptions[] = [visibleWhere(userId)];

  if (filters.muscleGroupId) {
    conditions.push({
      id: {
        [Op.in]: literal(
          `(SELECT "exerciseId" FROM "exercise_muscle_groups" WHERE "muscleGroupId" = ${Number(filters.muscleGroupId)})`
        )
      }
    });
  }

  return Exercise.findAll({
    where: { [Op.and]: conditions },
    include: [muscleGroupsInclude]
  });
}

export function findExerciseById(id: number, userId: number, transaction?: Transaction) {
  return Exercise.findOne({
    where: { id, ...visibleWhere(userId) },
    include: [muscleGroupsInclude],
    transaction
  });
}

/** Ejercicios visibles para el usuario entre los ids indicados. */
export function findVisibleExercisesByIds(userId: number, ids: number[]) {
  if (ids.length === 0) {
    return Promise.resolve([]);
  }

  return Exercise.findAll({
    where: { id: { [Op.in]: ids }, ...visibleWhere(userId) }
  });
}

export function countExercisesByIdsForUser(userId: number, ids: number[]): Promise<number> {
  return Exercise.count({
    where: { id: { [Op.in]: ids }, ...visibleWhere(userId) }
  });
}

export function createExercise(data: ExerciseCreateData, transaction?: Transaction) {
  return Exercise.create(data, { transaction });
}

export async function updateExercise(
  exercise: Exercise,
  data: Partial<ExerciseCreateData>,
  transaction?: Transaction
) {
  return exercise.update(data, { transaction });
}

export async function deleteExercise(exercise: Exercise) {
  await exercise.destroy();
}

export async function countExerciseUsage(exerciseId: number) {
  const [workoutSets, workoutTemplates] = await Promise.all([
    WorkoutSet.count({ where: { exerciseId } }),
    WorkoutTemplateExercise.count({
      where: { exerciseId },
      distinct: true,
      col: 'workoutTemplateId'
    })
  ]);

  return { workoutSets, workoutTemplates };
}
