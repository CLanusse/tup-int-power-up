import { ProgramWeek, ScheduledWorkout, TrainingProgram, WorkoutTemplate } from '../models';

export interface ProgramWeekCreateData {
  trainingProgramId: number;
  numeroSemana: number;
  nombre?: string | null;
  objetivo?: string | null;
  notas?: string | null;
  esDescarga?: boolean;
}

const programWeekInclude = [
  {
    model: ScheduledWorkout,
    as: 'scheduledWorkouts',
    include: [{ model: WorkoutTemplate, as: 'workoutTemplate' }]
  }
];

export function findProgramWeeksByTrainingProgramId(trainingProgramId: number) {
  return ProgramWeek.findAll({
    where: { trainingProgramId },
    include: programWeekInclude,
    order: [['numeroSemana', 'ASC'], [{ model: ScheduledWorkout, as: 'scheduledWorkouts' }, 'orden', 'ASC']]
  });
}

export function findProgramWeekById(id: number) {
  return ProgramWeek.findByPk(id, {
    include: programWeekInclude
  });
}

export function findProgramWeekWithProgram(id: number) {
  return ProgramWeek.findByPk(id, {
    include: [{ model: TrainingProgram, as: 'trainingProgram' }]
  });
}

export function createProgramWeek(data: ProgramWeekCreateData) {
  return ProgramWeek.create(data);
}

export function updateProgramWeek(programWeek: ProgramWeek, data: Partial<ProgramWeekCreateData>) {
  return programWeek.update(data);
}

export async function deleteProgramWeek(programWeek: ProgramWeek) {
  await programWeek.destroy();
}

export function findProgramWeekByNumber(trainingProgramId: number, numeroSemana: number) {
  return ProgramWeek.findOne({ where: { trainingProgramId, numeroSemana } });
}
