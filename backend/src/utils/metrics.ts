/**
 * Cálculos puros de métricas de entrenamiento.
 * No dependen de Express ni de la base de datos: se testean de forma unitaria.
 */

export const DEFAULT_TIME_ZONE = 'UTC';

export interface SetLike {
  repeticiones: number;
  peso: number;
  rpe?: number | null;
  rir?: number | null;
}

export function round(value: number, decimals = 2): number {
  return Number(value.toFixed(decimals));
}

/** Volumen de una serie: repeticiones * peso. */
export function calculateSetVolume(set: SetLike): number {
  return set.repeticiones * set.peso;
}

export function calculateTotalVolume(sets: SetLike[]): number {
  return sets.reduce((total, set) => total + calculateSetVolume(set), 0);
}

/** 1RM estimado con la fórmula de Epley: peso * (1 + repeticiones / 30). */
export function estimateOneRepMax(set: Pick<SetLike, 'peso' | 'repeticiones'>): number {
  if (set.repeticiones <= 1) {
    return set.peso;
  }

  return set.peso * (1 + set.repeticiones / 30);
}

export function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  return round(values.reduce((total, value) => total + value, 0) / values.length);
}

export function presentValues(values: (number | null | undefined)[]): number[] {
  return values.filter((value): value is number => value !== null && value !== undefined);
}

export function percentage(part: number, total: number): number {
  if (total <= 0) {
    return 0;
  }

  return Math.round((part / total) * 100);
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Devuelve la fecha calendario (YYYY-MM-DD) de un instante en una zona horaria.
 * Así, una sesión registrada a las 22:00 en Argentina (01:00 UTC del día
 * siguiente) se agrupa en el día correcto.
 */
export function toDateKey(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  return formatter.format(date);
}

/**
 * Nivel de intensidad de 1 a 4 para un mapa de calor de actividad,
 * relativo al día de mayor volumen del período.
 */
export function intensityLevel(dayVolume: number, maxVolume: number, workoutCount: number): number {
  if (maxVolume > 0) {
    return Math.max(1, Math.ceil((dayVolume / maxVolume) * 4));
  }

  return Math.min(workoutCount, 4);
}
