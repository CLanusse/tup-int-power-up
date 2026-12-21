export interface ScheduledWorkoutRequestBody {
  programWeekId: number;
  workoutTemplateId: number;
  nombre: string;
  diaSemana?: number | null;
  fechaProgramada?: string | null;
  orden: number;
  notas?: string | null;
}
