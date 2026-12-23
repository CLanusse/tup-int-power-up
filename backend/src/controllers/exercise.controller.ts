import { NextFunction, Request, Response } from 'express';
import {
  createExercise,
  deleteExercise,
  getExerciseById,
  listExercises,
  updateExercise
} from '../services/exercise.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { muscleGroupId } = req.query;
    const result = await listExercises(getAuthenticatedUser(req), {
      muscleGroupId: muscleGroupId === undefined ? undefined : Number(muscleGroupId)
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function show(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getExerciseById(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function store(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await createExercise(req.body, getAuthenticatedUser(req));
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateExercise(Number(req.params.id), req.body, getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function destroy(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteExercise(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
