import { ExerciseDifficulty } from '../models/Exercise';

export interface ExerciseRequestBody {
  nombre: string;
  descripcion?: string | null;
  dificultad?: ExerciseDifficulty | null;
  imagen?: string | null;
  muscleGroupIds?: number[];
  /** Solo admin: crea el ejercicio en el catálogo global. */
  global?: boolean;
}
