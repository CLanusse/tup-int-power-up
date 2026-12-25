import { Op, Order, OrderItem, WhereOptions } from 'sequelize';
import { Exercise, ProgramWeek, ScheduledWorkout, TrainingProgram, Workout, WorkoutSet, WorkoutTemplate, sequelize } from '../models';
import { buildSearchWhere } from '../utils/search';
import { SortSpec } from '../utils/listQuery';
import { CreateWorkoutBody, UpdateWorkoutBody } from '../types/workout.types';

const workoutInclude = [
  {
    model: WorkoutSet,
    as: 'series',
    include: [{ model: Exercise, as: 'exercise' }]
  },
  {
    model: WorkoutTemplate,
    as: 'workoutTemplate'
  },
  {
    model: ScheduledWorkout,
    as: 'scheduledWorkout',
    include: [
      { model: WorkoutTemplate, as: 'workoutTemplate' },
      {
        model: ProgramWeek,
        as: 'programWeek',
        attributes: ['id', 'numeroSemana', 'nombre', 'trainingProgramId'],
        include: [{ model: TrainingProgram, as: 'trainingProgram', attributes: ['id', 'nombre'] }]
      }
    ]
  }
];

export const WORKOUT_SORT: SortSpec = {
  fields: {
    timestamp: (direction) => [['timestamp', direction]],
    nombre: (direction) => [['nombre', direction], ['timestamp', 'DESC']]
  },
  defaultSort: 'timestamp',
  defaultOrder: 'desc'
};

export interface WorkoutListFilters {
  order: Order;
  q?: string;
  from?: Date;
  to?: Date;
  limit: number;
  offset: number;
}

function buildListWhere(userId: number, filters: Pick<WorkoutListFilters, 'q' | 'from' | 'to'>): WhereOptions {
  const where: WhereOptions = { userId };
  const search = buildSearchWhere(['Workout.nombre'], filters.q);

  if (search) {
    Object.assign(where, search);
  }

  if (filters.from || filters.to) {
    Object.assign(where, {
      timestamp: {
        ...(filters.from ? { [Op.gte]: filters.from } : {}),
        ...(filters.to ? { [Op.lte]: filters.to } : {})
      }
    });
  }

  return where;
}

/**
 * Historial paginado. Se cuenta y se pagina sobre workouts (sin incluir series)
 * para que el total no se vea afectado por los JOIN.
 */
export async function findWorkoutsPageByUser(userId: number, filters: WorkoutListFilters) {
  const where = buildListWhere(userId, filters);
  const { count, rows } = await Workout.findAndCountAll({
    where,
    attributes: ['id'],
    order: filters.order,
    limit: filters.limit,
    offset: filters.offset
  });

  const ids = rows.map((row) => row.id);
  const workouts = ids.length === 0
    ? []
    : await Workout.findAll({
      where: { id: { [Op.in]: ids } },
      include: workoutInclude,
      order: [...(filters.order as OrderItem[]), [{ model: WorkoutSet, as: 'series' }, 'id', 'ASC']]
    });

  return { total: count, workouts };
}

/** Ids de sesiones programadas que el usuario ya realizó, con su último registro. */
export async function findCompletedScheduledWorkouts(userId: number) {
  return Workout.findAll({
    where: { userId, scheduledWorkoutId: { [Op.ne]: null } },
    attributes: ['id', 'scheduledWorkoutId', 'timestamp'],
    order: [['timestamp', 'ASC']]
  });
}

export function findWorkoutByIdForUser(id: number, userId: number): Promise<Workout | null> {
  return Workout.findOne({
    where: { id, userId },
    include: workoutInclude,
    order: [[{ model: WorkoutSet, as: 'series' }, 'id', 'ASC']]
  });
}

export async function createWorkoutForUser(
  userId: number,
  data: CreateWorkoutBody
): Promise<Workout | null> {
  const { series = [], timestamp, ...workoutData } = data;

  const workout = await sequelize.transaction(async (transaction) => {
    const createdWorkout = await Workout.create(
      {
        ...workoutData,
        timestamp: timestamp ? new Date(timestamp) : new Date(),
        userId
      },
      { transaction }
    );

    if (series.length > 0) {
      await WorkoutSet.bulkCreate(
        series.map((serie) => ({
          ...serie,
          workoutId: createdWorkout.id
        })),
        { transaction, validate: true }
      );
    }

    return createdWorkout;
  });

  return findWorkoutByIdForUser(workout.id, userId);
}

export async function updateWorkoutForUser(
  workout: Workout,
  userId: number,
  data: UpdateWorkoutBody
): Promise<Workout | null> {
  const { series, timestamp, ...workoutData } = data;

  await sequelize.transaction(async (transaction) => {
    await workout.update(
      {
        ...workoutData,
        ...(timestamp ? { timestamp: new Date(timestamp) } : {})
      },
      { transaction }
    );

    if (series) {
      await WorkoutSet.destroy({ where: { workoutId: workout.id }, transaction });

      if (series.length > 0) {
        await WorkoutSet.bulkCreate(
          series.map((serie) => ({
            ...serie,
            workoutId: workout.id
          })),
          { transaction, validate: true }
        );
      }
    }
  });

  return findWorkoutByIdForUser(workout.id, userId);
}

export function deleteWorkout(workout: Workout): Promise<void> {
  return workout.destroy();
}
