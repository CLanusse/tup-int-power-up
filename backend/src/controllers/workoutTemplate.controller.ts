import { NextFunction, Request, Response } from 'express';
import {
  createWorkoutTemplate,
  deleteWorkoutTemplate,
  getWorkoutTemplateById,
  listWorkoutTemplates,
  updateWorkoutTemplate
} from '../services/workoutTemplate.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';
import { ListQuery } from '../utils/listQuery';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const result = await listWorkoutTemplates(getAuthenticatedUser(req), q, req.query as ListQuery);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function show(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getWorkoutTemplateById(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function store(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await createWorkoutTemplate(req.body, getAuthenticatedUser(req));
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateWorkoutTemplate(Number(req.params.id), req.body, getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function destroy(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteWorkoutTemplate(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
