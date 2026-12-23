import { NextFunction, Request, Response } from 'express';
import {
  createMuscleGroup,
  deleteMuscleGroup,
  getMuscleGroupById,
  listMuscleGroups,
  updateMuscleGroup
} from '../services/muscleGroup.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';
import { ListQuery } from '../utils/listQuery';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listMuscleGroups(getAuthenticatedUser(req), req.query as ListQuery & { q?: string });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function show(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getMuscleGroupById(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function store(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await createMuscleGroup(req.body, getAuthenticatedUser(req));
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateMuscleGroup(Number(req.params.id), req.body, getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function destroy(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteMuscleGroup(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
