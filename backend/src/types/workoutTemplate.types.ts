export interface WorkoutTemplateExerciseInput {
  exerciseId: number;
  repeticiones: number;
  orden?: number;
  peso?: number | null;
  rirObjetivo?: number | null;
  rpeObjetivo?: number | null;
}

export interface WorkoutTemplateRequestBody {
  nombre: string;
  descripcion?: string | null;
  tipo?: string | null;
  grupoMuscularEtiqueta?: string | null;
  dificultad?: string | null;
  tiempoEstimado?: number | null;
  /** Reemplaza todos los ejercicios planificados de la rutina. */
  ejercicios?: WorkoutTemplateExerciseInput[];
  /** Solo admin: crea la rutina en el catálogo global. */
  global?: boolean;
}
