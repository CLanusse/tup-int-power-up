export interface ProgramWeekRequestBody {
  trainingProgramId: number;
  numeroSemana: number;
  nombre?: string | null;
  objetivo?: string | null;
  notas?: string | null;
  esDescarga?: boolean;
}
