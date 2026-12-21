import { NextFunction, Request, Response } from 'express';
import {
  createProgramWeekService,
  deleteProgramWeekService,
  getProgramWeekById,
  listProgramWeeks,
  updateProgramWeekService
} from '../services/programWeek.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listProgramWeeks(Number(req.query.trainingProgramId), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function show(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getProgramWeekById(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function store(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await createProgramWeekService(req.body, getAuthenticatedUser(req));
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateProgramWeekService(Number(req.params.id), req.body, getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function destroy(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteProgramWeekService(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
