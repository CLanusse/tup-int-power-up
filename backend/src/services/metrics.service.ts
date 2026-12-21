import { Exercise, MuscleGroup, ProgramWeek, ScheduledWorkout, TrainingProgram, Workout, WorkoutSet, WorkoutTemplate } from '../models';
import { findExerciseById } from '../repositories/exercise.repository';
import { findMetricWorkouts } from '../repositories/metrics.repository';
import { findTrainingProgramsWithSessions } from '../repositories/trainingProgram.repository';
import { findCompletedScheduledWorkouts } from '../repositories/workout.repository';
import { MetricsQuery } from '../types/metrics.types';
import { AppError } from '../utils/AppError';
import { assertDateOrder, parseOptionalDate } from '../utils/dates';
import {
  average,
  calculateSetVolume,
  calculateTotalVolume,
  DEFAULT_TIME_ZONE,
  estimateOneRepMax,
  intensityLevel,
  percentage,
  presentValues,
  round,
  toDateKey
} from '../utils/metrics';

function parseRange(query: MetricsQuery) {
  const from = parseOptionalDate(query.from, 'from') ?? undefined;
  const to = parseOptionalDate(query.to, 'to') ?? undefined;
  assertDateOrder(from, to, 'from no puede ser posterior a to');
  return { from, to };
}

function getWorkoutSets(workout: Workout): WorkoutSet[] {
  return (workout.get('series') as WorkoutSet[] | undefined) ?? [];
}

export async function getMetricsSummary(userId: number, query: MetricsQuery) {
  const range = parseRange(query);
  const workouts = await findMetricWorkouts(userId, range);
  const sets = workouts.flatMap(getWorkoutSets);

  return {
    summary: {
      workouts: workouts.length,
      completedScheduledWorkouts: workouts.filter((workout) => workout.scheduledWorkoutId !== null).length,
      freeWorkouts: workouts.filter((workout) => workout.scheduledWorkoutId === null).length,
      totalSets: sets.length,
      totalRepetitions: sets.reduce((total, set) => total + set.repeticiones, 0),
      totalVolume: round(calculateTotalVolume(sets)),
      averageSetsPerWorkout: workouts.length > 0 ? round(sets.length / workouts.length) : 0,
      averageRpe: average(presentValues(sets.map((set) => set.rpe))),
      averageRir: average(presentValues(sets.map((set) => set.rir))),
      range: {
        from: range.from?.toISOString() ?? null,
        to: range.to?.toISOString() ?? null
      }
    }
  };
}

export async function getActivityHeatmap(userId: number, query: MetricsQuery) {
  const range = parseRange(query);
  const timeZone = query.tz || DEFAULT_TIME_ZONE;
  const workouts = await findMetricWorkouts(userId, range);
  const days = new Map<string, {
    date: string;
    workoutCount: number;
    completedScheduledWorkouts: number;
    setCount: number;
    totalVolume: number;
  }>();

  for (const workout of workouts) {
    const date = toDateKey(workout.timestamp, timeZone);
    const sets = getWorkoutSets(workout);
    const current = days.get(date) ?? {
      date,
      workoutCount: 0,
      completedScheduledWorkouts: 0,
      setCount: 0,
      totalVolume: 0
    };

    current.workoutCount += 1;
    current.completedScheduledWorkouts += workout.scheduledWorkoutId !== null ? 1 : 0;
    current.setCount += sets.length;
    current.totalVolume += calculateTotalVolume(sets);
    days.set(date, current);
  }

  const activity = Array.from(days.values());
  const maxVolume = Math.max(0, ...activity.map((day) => day.totalVolume));

  return {
    timeZone,
    activity: activity.map((day) => ({
      ...day,
      totalVolume: round(day.totalVolume),
      intensityLevel: intensityLevel(day.totalVolume, maxVolume, day.workoutCount)
    }))
  };
}

export async function getExerciseProgress(userId: number, exerciseId: number, query: MetricsQuery) {
  const exercise = await findExerciseById(exerciseId, userId);

  if (!exercise) {
    throw new AppError('Ejercicio no encontrado', 404);
  }

  const range = parseRange(query);
  const workouts = await findMetricWorkouts(userId, range);
  const progress = workouts
    .map((workout) => {
      const sets = getWorkoutSets(workout).filter((set) => set.exerciseId === exerciseId);

      if (sets.length === 0) {
        return null;
      }

      return {
        date: workout.timestamp.toISOString(),
        workoutId: workout.id,
        workoutName: workout.nombre,
        setCount: sets.length,
        maxWeight: round(Math.max(...sets.map((set) => set.peso))),
        maxRepetitions: Math.max(...sets.map((set) => set.repeticiones)),
        totalVolume: round(calculateTotalVolume(sets)),
        estimatedOneRepMax: round(Math.max(...sets.map(estimateOneRepMax))),
        averageRpe: average(presentValues(sets.map((set) => set.rpe))),
        averageRir: average(presentValues(sets.map((set) => set.rir)))
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return {
    exercise,
    progress
  };
}

/**
 * Volumen por grupo muscular. Si un ejercicio trabaja varios grupos, su volumen
 * se suma completo a cada uno (criterio habitual para contar series por grupo).
 */
export async function getMuscleGroupVolume(userId: number, query: MetricsQuery) {
  const range = parseRange(query);
  const workouts = await findMetricWorkouts(userId, range);
  const groups = new Map<string, {
    muscleGroupId: number | null;
    nombre: string;
    setCount: number;
    totalVolume: number;
  }>();

  for (const set of workouts.flatMap(getWorkoutSets)) {
    const exercise = set.get('exercise') as Exercise | undefined;
    const muscleGroups = (exercise?.get('muscleGroups') as MuscleGroup[] | undefined) ?? [];
    const targets = muscleGroups.length > 0
      ? muscleGroups.map((group) => ({ id: group.id as number | null, nombre: group.nombre }))
      : [{ id: null, nombre: 'Sin grupo muscular' }];

    for (const target of targets) {
      const key = String(target.id);
      const current = groups.get(key) ?? {
        muscleGroupId: target.id,
        nombre: target.nombre,
        setCount: 0,
        totalVolume: 0
      };

      current.setCount += 1;
      current.totalVolume += calculateSetVolume(set);
      groups.set(key, current);
    }
  }

  return {
    muscleGroups: Array.from(groups.values())
      .map((group) => ({ ...group, totalVolume: round(group.totalVolume) }))
      .sort((a, b) => b.totalVolume - a.totalVolume)
  };
}

interface CompletedSession {
  workoutId: number;
  timestamp: Date;
}

function buildSessionAdherence(session: ScheduledWorkout, completed: Map<number, CompletedSession>) {
  const done = completed.get(session.id);
  const template = session.get('workoutTemplate') as WorkoutTemplate | undefined;

  return {
    scheduledWorkoutId: session.id,
    nombre: session.nombre,
    orden: session.orden,
    diaSemana: session.diaSemana,
    fechaProgramada: session.fechaProgramada,
    workoutTemplateId: session.workoutTemplateId,
    workoutTemplateNombre: template?.nombre ?? null,
    completada: Boolean(done),
    workoutId: done?.workoutId ?? null,
    fechaRealizada: done?.timestamp ?? null
  };
}

function buildProgramAdherence(program: TrainingProgram, completed: Map<number, CompletedSession>) {
  const weeks = (program.get('weeks') as ProgramWeek[] | undefined) ?? [];

  const semanas = weeks.map((week) => {
    const sessions = (week.get('scheduledWorkouts') as ScheduledWorkout[] | undefined) ?? [];
    const sesiones = sessions.map((session) => buildSessionAdherence(session, completed));
    const realizadas = sesiones.filter((session) => session.completada).length;

    return {
      programWeekId: week.id,
      numeroSemana: week.numeroSemana,
      nombre: week.nombre,
      esDescarga: week.esDescarga,
      programadas: sesiones.length,
      realizadas,
      porcentaje: percentage(realizadas, sesiones.length),
      sesiones
    };
  });

  const totalProgramadas = semanas.reduce((total, week) => total + week.programadas, 0);
  const totalRealizadas = semanas.reduce((total, week) => total + week.realizadas, 0);
  const proxima = semanas
    .flatMap((week) => week.sesiones.map((session) => ({ ...session, numeroSemana: week.numeroSemana })))
    .find((session) => !session.completada);

  return {
    trainingProgramId: program.id,
    nombre: program.nombre,
    estado: program.estado,
    esGlobal: program.userId === null,
    totalProgramadas,
    totalRealizadas,
    porcentaje: percentage(totalRealizadas, totalProgramadas),
    proximaSesion: proxima ?? null,
    semanas
  };
}

/**
 * Cumplimiento de los planes: sesiones programadas vs. realizadas por el usuario.
 * Una sesión cuenta como realizada si el usuario registró un entrenamiento
 * vinculado a ella. Los planes globales se evalúan para cada usuario.
 */
export async function getProgramAdherence(userId: number, trainingProgramId?: number) {
  const [programs, completedWorkouts] = await Promise.all([
    findTrainingProgramsWithSessions(userId, trainingProgramId),
    findCompletedScheduledWorkouts(userId)
  ]);

  if (trainingProgramId && programs.length === 0) {
    throw new AppError('Programa de entrenamiento no encontrado', 404);
  }

  // Ordenados por fecha ascendente: el último registro de cada sesión queda en el mapa.
  const completed = new Map<number, CompletedSession>();
  for (const workout of completedWorkouts) {
    completed.set(workout.scheduledWorkoutId as number, { workoutId: workout.id, timestamp: workout.timestamp });
  }

  return {
    programs: programs.map((program) => buildProgramAdherence(program, completed))
  };
}
