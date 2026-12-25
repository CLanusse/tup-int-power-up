import { Request } from 'express';
import { AuthUser } from '../types/auth.types';
import { AppError } from './AppError';

export function getAuthenticatedUser(req: Request): AuthUser {
  if (!req.user) {
    throw new AppError('Usuario no autenticado', 401);
  }

  return req.user;
}

export function getAuthenticatedUserId(req: Request): number {
  return getAuthenticatedUser(req).id;
}
