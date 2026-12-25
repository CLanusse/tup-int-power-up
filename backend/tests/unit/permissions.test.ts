import { describe, expect, it } from 'vitest';
import { AuthUser } from '../../src/types/auth.types';
import { AppError } from '../../src/utils/AppError';
import {
  assertCanModify,
  canModifyResource,
  canReadResource,
  isAdmin,
  resolveOwnerId
} from '../../src/utils/permissions';

const usuario: AuthUser = { id: 1, email: 'ana@test.com', rol: 'usuario' };
const otroUsuario: AuthUser = { id: 2, email: 'beto@test.com', rol: 'usuario' };
const admin: AuthUser = { id: 3, email: 'admin@test.com', rol: 'admin' };

describe('lectura de recursos', () => {
  it('todos ven los recursos globales', () => {
    expect(canReadResource(null, usuario.id)).toBe(true);
  });

  it('solo el propietario ve un recurso personal', () => {
    expect(canReadResource(1, usuario.id)).toBe(true);
    expect(canReadResource(1, otroUsuario.id)).toBe(false);
  });
});

describe('modificación de recursos', () => {
  it('el propietario modifica su recurso personal', () => {
    expect(canModifyResource(1, usuario)).toBe(true);
  });

  it('nadie modifica recursos personales ajenos, ni siquiera un admin', () => {
    expect(canModifyResource(1, otroUsuario)).toBe(false);
    expect(canModifyResource(1, admin)).toBe(false);
  });

  it('solo un admin modifica recursos globales', () => {
    expect(canModifyResource(null, usuario)).toBe(false);
    expect(canModifyResource(null, admin)).toBe(true);
  });

  it('assertCanModify lanza 403 con un mensaje claro', () => {
    expect(() => assertCanModify(null, usuario, 'un ejercicio')).toThrowError(
      'Solo un administrador puede modificar un ejercicio global'
    );

    try {
      assertCanModify(1, otroUsuario, 'una rutina');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(403);
    }
  });
});

describe('propietario de un recurso nuevo', () => {
  it('por defecto el recurso es personal', () => {
    expect(resolveOwnerId(usuario)).toBe(1);
    expect(resolveOwnerId(admin, false)).toBe(3);
  });

  it('un admin puede crear recursos globales', () => {
    expect(resolveOwnerId(admin, true)).toBeNull();
  });

  it('un usuario no puede crear recursos globales', () => {
    expect(() => resolveOwnerId(usuario, true)).toThrowError(AppError);
  });

  it('identifica administradores', () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(usuario)).toBe(false);
  });
});
