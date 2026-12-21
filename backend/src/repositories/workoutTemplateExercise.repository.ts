import { WorkoutTemplateExercise } from '../models';
import { Exercise } from '../models/Exercise';

export interface WorkoutTemplateExerciseCreateData {
  workoutTemplateId: number;
  exerciseId: number;
  orden: number;
  repeticiones: number;
  peso?: number | null;
  rirObjetivo?: number | null;
  rpeObjetivo?: number | null;
}

export async function findWorkoutTemplateExercisesByWorkoutTemplateId(workoutTemplateId: number) {
  return WorkoutTemplateExercise.findAll({
    where: { workoutTemplateId },
    order: [['orden', 'ASC']],
    include: [
      {
        model: Exercise,
        as: 'exercise'
      }
    ]
  });
}

export async function findWorkoutTemplateExerciseById(id: number) {
  return WorkoutTemplateExercise.findByPk(id, {
    include: [
      {
        model: Exercise,
        as: 'exercise'
      }
    ]
  });
}

export async function createWorkoutTemplateExercise(data: WorkoutTemplateExerciseCreateData) {
  return WorkoutTemplateExercise.create(data);
}

export function updateWorkoutTemplateExercise(
  workoutTemplateExercise: WorkoutTemplateExercise,
  data: Partial<WorkoutTemplateExerciseCreateData>
) {
  return workoutTemplateExercise.update(data);
}

export async function deleteWorkoutTemplateExercise(workoutTemplateExercise: WorkoutTemplateExercise) {
  await workoutTemplateExercise.destroy();
}
