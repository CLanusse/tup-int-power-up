import { NextFunction, Request, Response } from 'express';
import { ForeignKeyConstraintError, UniqueConstraintError, ValidationError } from 'sequelize';
import { AppError } from '../utils/AppError';

interface HttpErrorBody {
  error: string;
  code?: string;
  details?: { field?: string; message: string }[];
  message?: string;
}

interface MappedError {
  status: number;
  body: HttpErrorBody;
}

function isJsonSyntaxError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && (error as { type?: string }).type === 'entity.parse.failed';
}

/**
 * Traduce errores conocidos a respuestas HTTP.
 * Devuelve null cuando el error es inesperado (500).
 */
export function mapKnownError(error: unknown): MappedError | null {
  if (error instanceof AppError) {
    return {
      status: error.statusCode,
      body: error.code ? { error: error.message, code: error.code } : { error: error.message }
    };
  }

  if (isJsonSyntaxError(error)) {
    return { status: 400, body: { error: 'El cuerpo de la solicitud no es un JSON valido' } };
  }

  // UniqueConstraintError extiende ValidationError: se evalúa primero.
  if (error instanceof UniqueConstraintError) {
    return {
      status: 409,
      body: {
        error: 'Ya existe un registro con esos datos',
        details: error.errors.map((item) => ({ field: item.path ?? undefined, message: item.message }))
      }
    };
  }

  if (error instanceof ForeignKeyConstraintError) {
    return {
      status: 409,
      body: { error: 'No se puede completar la operacion porque hay registros relacionados' }
    };
  }

  if (error instanceof ValidationError) {
    return {
      status: 400,
      body: {
        error: 'Datos invalidos',
        details: error.errors.map((item) => ({ field: item.path ?? undefined, message: item.message }))
      }
    };
  }

  return null;
}

export function errorHandler(
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const mapped = mapKnownError(error);

  if (mapped) {
    res.status(mapped.status).json(mapped.body);
    return;
  }

  console.error(error);
  res.status(500).json({
    error: 'Error interno del servidor',
    message: process.env.NODE_ENV === 'development' ? error.message : undefined
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: 'Ruta no encontrada',
    path: req.originalUrl
  });
}
