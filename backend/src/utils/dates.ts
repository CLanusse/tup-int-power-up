import { AppError } from './AppError';

/**
 * Convierte un valor opcional de fecha.
 *   undefined     -> undefined (no modificar)
 *   null / ''     -> null      (borrar la fecha)
 *   texto válido  -> Date
 */
export function parseOptionalDate(value: string | null | undefined, fieldName: string): Date | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null || !value.trim()) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new AppError(`${fieldName} debe ser una fecha valida`, 400);
  }

  return date;
}

export function assertDateOrder(from: Date | null | undefined, to: Date | null | undefined, message: string): void {
  if (from && to && from.getTime() > to.getTime()) {
    throw new AppError(message, 400);
  }
}
