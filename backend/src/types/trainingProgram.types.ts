export interface TrainingProgramRequestBody {
  nombre: string;
  descripcion?: string | null;
  objetivo?: string | null;
  fechaInicio?: string | null;
  fechaFin?: string | null;
  estado?: string | null;
  /** Solo admin: crea el programa en el catálogo global. */
  global?: boolean;
}
