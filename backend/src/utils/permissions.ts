import { AuthUser } from '../types/auth.types';
import { AppError } from './AppError';

/**
 * Política de acceso a recursos con propietario.
 *
 *   userId = null      -> recurso global (catálogo PowerUp)
 *   userId = usuario   -> recurso personal
 *
 * Lectura: cualquier usuario ve los recursos globales y los propios.
 * Escritura: el propietario modifica sus recursos; los globales solo un admin.
 */

export function isAdmin(user: Pick<AuthUser, 'rol'>): boolean {
  return user.rol === 'admin';
}

export function isGlobalResource(ownerId: number | null | undefined): boolean {
  return ownerId === null || ownerId === undefined;
}

export function canReadResource(ownerId: number | null | undefined, userId: number): boolean {
  return isGlobalResource(ownerId) || ownerId === userId;
}

export function canModifyResource(ownerId: number | null | undefined, user: AuthUser): boolean {
  if (isGlobalResource(ownerId)) {
    return isAdmin(user);
  }

  return ownerId === user.id;
}

/**
 * Lanza 403 si el usuario no puede modificar el recurso.
 * @param resourceLabel texto con artículo, por ejemplo "un ejercicio".
 */
export function assertCanModify(
  ownerId: number | null | undefined,
  user: AuthUser,
  resourceLabel: string
): void {
  if (canModifyResource(ownerId, user)) {
    return;
  }

  if (isGlobalResource(ownerId)) {
    throw new AppError(`Solo un administrador puede modificar ${resourceLabel} global`, 403);
  }

  throw new AppError(`No tenés permiso para modificar ${resourceLabel}`, 403);
}

/**
 * Determina el propietario de un recurso nuevo.
 * Un admin puede crear recursos globales enviando global = true.
 */
export function resolveOwnerId(user: AuthUser, global?: boolean): number | null {
  if (!global) {
    return user.id;
  }

  if (!isAdmin(user)) {
    throw new AppError('Solo un administrador puede crear recursos globales', 403);
  }

  return null;
}
