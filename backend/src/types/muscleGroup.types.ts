export interface MuscleGroupRequestBody {
  nombre: string;
  /** Solo admin: crea el grupo muscular en el catálogo global. */
  global?: boolean;
}
