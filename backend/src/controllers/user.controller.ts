import { NextFunction, Request, Response } from 'express';
import { createUser, deleteUser, getUser, listUsers, updateUser, updateUserRole } from '../services/user.service';
import { ListUsersQuery } from '../types/user.types';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await listUsers(req.query as ListUsersQuery));
  } catch (error) {
    next(error);
  }
}

export async function show(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await getUser(Number(req.params.id)));
  } catch (error) {
    next(error);
  }
}

export async function store(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.status(201).json(await createUser(req.body));
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await updateUser(Number(req.params.id), req.body, getAuthenticatedUser(req)));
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

export async function destroy(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await deleteUser(Number(req.params.id), getAuthenticatedUser(req)));
  } catch (error) {
    next(error);
  }
}
