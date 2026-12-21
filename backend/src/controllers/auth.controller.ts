import { NextFunction, Request, Response } from 'express';
import {
  changePassword,
  getProfile,
  loginUser,
  registerUser,
  updateProfile
} from '../services/auth.service';
import { getAuthenticatedUserId } from '../utils/getAuthenticatedUserId';

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await registerUser(req.body);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await loginUser(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function perfil(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getProfile(getAuthenticatedUserId(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function actualizarPerfil(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateProfile(getAuthenticatedUserId(req), req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function cambiarPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await changePassword(getAuthenticatedUserId(req), req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}
