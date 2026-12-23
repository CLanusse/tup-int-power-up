import { Op, WhereOptions } from 'sequelize';
import { ProgramWeek, ScheduledWorkout, TrainingProgram, WorkoutTemplate } from '../models';
import { buildSearchWhere } from '../utils/search';
import { ListQuery, SortSpec, findList, resolveOrder } from '../utils/listQuery';

export interface TrainingProgramFilters {
  q?: string;
  estado?: 'activo' | 'pausado' | 'finalizado';
}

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

export const TRAINING_PROGRAM_SORT: SortSpec = {
  fields: {
    nombre: (direction) => [['nombre', direction]],
    estado: (direction) => [['estado', direction], ['nombre', 'ASC']],
    fechaInicio: (direction) => [['fechaInicio', direction]],
    createdAt: (direction) => [['createdAt', direction]]
  },
  defaultSort: 'createdAt',
  defaultOrder: 'desc'
};

/** Planes visibles, con búsqueda por nombre (?q=), filtro por estado, orden y paginación. */
export function findTrainingPrograms(userId: number, filters: TrainingProgramFilters = {}, query: ListQuery = {}) {
  const conditions: WhereOptions[] = [{ [Op.or]: [{ userId: null }, { userId }] }];
  const search = buildSearchWhere(['TrainingProgram.nombre'], filters.q);

  if (search) conditions.push(search);
  if (filters.estado) conditions.push({ estado: filters.estado });

  return findList(TrainingProgram, { where: { [Op.and]: conditions }, order: resolveOrder(query, TRAINING_PROGRAM_SORT) }, query);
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
