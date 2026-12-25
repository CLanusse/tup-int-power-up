import { describe, expect, it, vi } from 'vitest';
import { ForeignKeyConstraintError, UniqueConstraintError, ValidationError, ValidationErrorItem } from 'sequelize';
import { mapKnownError } from '../../src/middlewares/error.middleware';
import { requireRole } from '../../src/middlewares/auth.middleware';
import { AppError } from '../../src/utils/AppError';

// mapKnownError solo lee message y path de cada ítem.
function item(message: string, path: string): ValidationErrorItem {
  return { message, path } as unknown as ValidationErrorItem;
}

describe('traducción de errores a HTTP', () => {
  it('respeta el código de AppError', () => {
    expect(mapKnownError(new AppError('No encontrado', 404))).toEqual({
      status: 404,
      body: { error: 'No encontrado' }
    });
  });

  it('incluye el código del error cuando lo tiene', () => {
    expect(mapKnownError(new AppError('Verificá tu email', 403, 'EMAIL_NOT_VERIFIED'))).toEqual({
      status: 403,
      body: { error: 'Verificá tu email', code: 'EMAIL_NOT_VERIFIED' }
    });
  });

  it('una restricción única devuelve 409 y no 500', () => {
    const error = new UniqueConstraintError({ errors: [item('email must be unique', 'email')] });
    const mapped = mapKnownError(error);

    expect(mapped?.status).toBe(409);
    expect(mapped?.body.details).toEqual([{ field: 'email', message: 'email must be unique' }]);
  });

  it('una clave foránea en uso devuelve 409', () => {
    const error = new ForeignKeyConstraintError({ message: 'fk' });
    expect(mapKnownError(error)?.status).toBe(409);
  });

  it('una validación del modelo devuelve 400', () => {
    const error = new ValidationError('invalid', [item('Validation len on nombre failed', 'nombre')]);
    expect(mapKnownError(error)).toMatchObject({ status: 400, body: { error: 'Datos invalidos' } });
  });

  it('un JSON mal formado devuelve 400', () => {
    expect(mapKnownError({ type: 'entity.parse.failed' })?.status).toBe(400);
  });

  it('los errores desconocidos se dejan para el 500', () => {
    expect(mapKnownError(new Error('boom'))).toBeNull();
  });
});

describe('requireRole', () => {
  function run(user?: { id: number; email: string; rol: 'usuario' | 'admin' }) {
    const req = { user } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    requireRole('admin')(req, res as never, next);
    return { res, next };
  }

  it('deja pasar al rol requerido', () => {
    const { next, res } = run({ id: 1, email: 'a@test.com', rol: 'admin' });
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('rechaza con 403 a otros roles', () => {
    const { next, res } = run({ id: 1, email: 'a@test.com', rol: 'usuario' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('rechaza con 401 si no hay usuario', () => {
    const { res } = run();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});
