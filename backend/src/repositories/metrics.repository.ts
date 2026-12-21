import { Op, WhereOptions } from 'sequelize';
import { Exercise, MuscleGroup, Workout, WorkoutSet } from '../models';
import { ParsedMetricsRange } from '../types/metrics.types';

function buildWorkoutWhere(userId: number, range: ParsedMetricsRange): WhereOptions {
  const where: WhereOptions = { userId };

  if (range.from || range.to) {
    where.timestamp = {
      ...(range.from ? { [Op.gte]: range.from } : {}),
      ...(range.to ? { [Op.lte]: range.to } : {})
    };
  }

  return where;
}

export function findMetricWorkouts(userId: number, range: ParsedMetricsRange): Promise<Workout[]> {
  return Workout.findAll({
    where: buildWorkoutWhere(userId, range),
    include: [
      {
        model: WorkoutSet,
        as: 'series',
        include: [
          {
            model: Exercise,
            as: 'exercise',
            include: [{ model: MuscleGroup, as: 'muscleGroups', through: { attributes: [] } }]
          }
        ]
      }
    ],
    order: [['timestamp', 'ASC']]
  });
}
