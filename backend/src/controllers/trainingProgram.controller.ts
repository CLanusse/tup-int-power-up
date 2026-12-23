import { NextFunction, Request, Response } from 'express';
import {
  createTrainingProgram,
  deleteTrainingProgram,
  getTrainingProgramById,
  listTrainingPrograms,
  updateTrainingProgram
} from '../services/trainingProgram.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';
import { TrainingProgramFilters } from '../repositories/trainingProgram.repository';
import { ListQuery } from '../utils/listQuery';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { q, estado } = req.query;
    const result = await listTrainingPrograms(getAuthenticatedUser(req), {
      q: typeof q === 'string' ? q : undefined,
      estado: estado as TrainingProgramFilters['estado']
    }, req.query as ListQuery);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function show(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getTrainingProgramById(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function store(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await createTrainingProgram(req.body, getAuthenticatedUser(req));
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateTrainingProgram(Number(req.params.id), req.body, getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function destroy(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteTrainingProgram(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
