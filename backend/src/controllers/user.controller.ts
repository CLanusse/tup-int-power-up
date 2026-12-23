import { NextFunction, Request, Response } from 'express';
import { listUsers, updateUserRole } from '../services/user.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';

export async function index(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await listUsers());
  } catch (error) {
    next(error);
  }
}

export async function updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateUserRole(Number(req.params.id), req.body.rol, getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}