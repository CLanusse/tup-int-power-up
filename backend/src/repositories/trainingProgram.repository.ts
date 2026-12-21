import { Op } from 'sequelize';
import { ProgramWeek, ScheduledWorkout, TrainingProgram, WorkoutTemplate } from '../models';

export interface TrainingProgramCreateData {
  nombre: string;
  descripcion?: string | null;
  objetivo?: string | null;
  userId?: number | null;
  fechaInicio?: Date | null;
  fechaFin?: Date | null;
  estado?: string | null;
}

const trainingProgramInclude = [
  {
    model: ProgramWeek,
    as: 'weeks',
    include: [
      {
        model: ScheduledWorkout,
        as: 'scheduledWorkouts',
        include: [{ model: WorkoutTemplate, as: 'workoutTemplate' }]
      }
    ]
  }
];

export function findTrainingPrograms(userId: number) {
  return TrainingProgram.findAll({
    where: {
      [Op.or]: [{ userId: null }, { userId }]
    },
    order: [['createdAt', 'DESC']]
  });
}

export function findTrainingProgramById(id: number, userId: number) {
  return TrainingProgram.findOne({
    where: {
      id,
      [Op.or]: [{ userId: null }, { userId }]
    },
    include: trainingProgramInclude,
    order: [
      [{ model: ProgramWeek, as: 'weeks' }, 'numeroSemana', 'ASC'],
      [{ model: ProgramWeek, as: 'weeks' }, { model: ScheduledWorkout, as: 'scheduledWorkouts' }, 'orden', 'ASC']
    ]
  });
}

export function createTrainingProgram(data: TrainingProgramCreateData) {
  return TrainingProgram.create(data);
}

export function updateTrainingProgram(trainingProgram: TrainingProgram, data: Partial<TrainingProgramCreateData>) {
  return trainingProgram.update(data);
}

export async function deleteTrainingProgram(trainingProgram: TrainingProgram) {
  await trainingProgram.destroy();
}

/** Programas visibles con semanas y sesiones, para calcular cumplimiento. */
export function findTrainingProgramsWithSessions(userId: number, trainingProgramId?: number) {
  return TrainingProgram.findAll({
    where: {
      ...(trainingProgramId ? { id: trainingProgramId } : {}),
      [Op.or]: [{ userId: null }, { userId }]
    },
    include: trainingProgramInclude,
    order: [
      ['createdAt', 'DESC'],
      [{ model: ProgramWeek, as: 'weeks' }, 'numeroSemana', 'ASC'],
      [{ model: ProgramWeek, as: 'weeks' }, { model: ScheduledWorkout, as: 'scheduledWorkouts' }, 'orden', 'ASC']
    ]
  });
}
