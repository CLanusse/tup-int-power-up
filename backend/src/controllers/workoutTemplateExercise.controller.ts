import { NextFunction, Request, Response } from 'express';
import {
  createWorkoutTemplateExerciseService,
  deleteWorkoutTemplateExerciseService,
  getWorkoutTemplateExerciseById,
  listWorkoutTemplateExercises,
  updateWorkoutTemplateExerciseService
} from '../services/workoutTemplateExercise.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listWorkoutTemplateExercises(Number(req.query.workoutTemplateId), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function show(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getWorkoutTemplateExerciseById(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function store(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await createWorkoutTemplateExerciseService(req.body, getAuthenticatedUser(req));
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateWorkoutTemplateExerciseService(Number(req.params.id), req.body, getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function destroy(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteWorkoutTemplateExerciseService(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
