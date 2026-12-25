import { NextFunction, Request, Response } from 'express';
import {
  createScheduledWorkoutService,
  deleteScheduledWorkoutService,
  getScheduledWorkoutById,
  listScheduledWorkouts,
  updateScheduledWorkoutService
} from '../services/scheduledWorkout.service';
import { getAuthenticatedUser } from '../utils/getAuthenticatedUserId';

export async function index(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listScheduledWorkouts(Number(req.query.programWeekId), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function show(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getScheduledWorkoutById(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function store(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await createScheduledWorkoutService(req.body, getAuthenticatedUser(req));
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await updateScheduledWorkoutService(Number(req.params.id), req.body, getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function destroy(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteScheduledWorkoutService(Number(req.params.id), getAuthenticatedUser(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
