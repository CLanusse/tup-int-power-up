import { NextFunction, Request, Response } from 'express';
import {
  getActivityHeatmap,
  getExerciseProgress,
  getMetricsSummary,
  getMuscleGroupVolume,
  getProgramAdherence
} from '../services/metrics.service';
import { getAuthenticatedUserId } from '../utils/getAuthenticatedUserId';

export async function summary(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await getMetricsSummary(getAuthenticatedUserId(req), req.query));
  } catch (error) {
    next(error);
  }
}

export async function activityHeatmap(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await getActivityHeatmap(getAuthenticatedUserId(req), req.query));
  } catch (error) {
    next(error);
  }
}

export async function exerciseProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const exerciseId = Number(req.query.exerciseId);
    res.json(await getExerciseProgress(getAuthenticatedUserId(req), exerciseId, req.query));
  } catch (error) {
    next(error);
  }
}

export async function muscleGroupVolume(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await getMuscleGroupVolume(getAuthenticatedUserId(req), req.query));
  } catch (error) {
    next(error);
  }
}

export async function programAdherence(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const trainingProgramId = req.query.trainingProgramId === undefined
      ? undefined
      : Number(req.query.trainingProgramId);
    res.json(await getProgramAdherence(getAuthenticatedUserId(req), trainingProgramId));
  } catch (error) {
    next(error);
  }
}
