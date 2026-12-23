import { NextFunction, Request, Response } from 'express';
import {
  createExercise,
  deleteExercise,
  getExerciseById,
  listExercises,
  updateExercise
} from '../services/exercise.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';
import { ExerciseFilters } from '../repositories/exercise.repository';
import { ListQuery } from '../utils/listQuery';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { q, dificultad, muscleGroupId } = req.query;
    const result = await listExercises(getAuthenticatedUser(req), {
      q: typeof q === 'string' ? q : undefined,
      dificultad: dificultad as ExerciseFilters['dificultad'],
      muscleGroupId: muscleGroupId === undefined ? undefined : Number(muscleGroupId)
    }, req.query as ListQuery);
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
