import { Op, Transaction, WhereOptions, literal } from 'sequelize';
import { ListQuery, SortSpec, findList, resolveOrder } from '../utils/listQuery';
import { Exercise, MuscleGroup, WorkoutSet, WorkoutTemplateExercise } from '../models';
import { ExerciseDifficulty } from '../models/Exercise';
import { buildSearchWhere } from '../utils/search';

export interface ExerciseFilters {
  q?: string;
  dificultad?: ExerciseDifficulty;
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
 * Ejercicios visibles con búsqueda (nombre o descripción) y filtros. Todo se resuelve
 * en la base: el filtro por grupo usa una subconsulta para que cada ejercicio siga
 * trayendo todos sus grupos musculares.
 */
const DIFFICULTY_ORDER = literal(
  `CASE "Exercise"."dificultad" WHEN 'principiante' THEN 1 WHEN 'intermedio' THEN 2 WHEN 'avanzado' THEN 3 ELSE 4 END`
);

export const EXERCISE_SORT: SortSpec = {
  fields: {
    nombre: (direction) => [['nombre', direction]],
    dificultad: (direction) => [[DIFFICULTY_ORDER, direction], ['nombre', 'ASC']],
    createdAt: (direction) => [['createdAt', direction]]
  },
  defaultSort: 'nombre',
  defaultOrder: 'asc'
};

export function findExercises(userId: number, filters: ExerciseFilters = {}, query: ListQuery = {}) {
  const conditions: WhereOptions[] = [visibleWhere(userId)];
  const search = buildSearchWhere(['Exercise.nombre', 'Exercise.descripcion'], filters.q);

  if (search) conditions.push(search);
  if (filters.dificultad) conditions.push({ dificultad: filters.dificultad });
  if (filters.muscleGroupId) {
    conditions.push({
      id: {
        [Op.in]: literal(
          `(SELECT "exerciseId" FROM "exercise_muscle_groups" WHERE "muscleGroupId" = ${Number(filters.muscleGroupId)})`
        )
      }
    });
  }

  return findList(
    Exercise,
    { where: { [Op.and]: conditions }, include: [muscleGroupsInclude], order: resolveOrder(query, EXERCISE_SORT) },
    query
  );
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
