import request from 'supertest';
import app from '../../src/app';
import { generarToken } from '../../src/middlewares/auth.middleware';
import { Exercise, ExerciseMuscleGroup, MuscleGroup, User } from '../../src/models';
import { Role } from '../../src/types/auth.types';

export const api = () => request(app);

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

let sequence = 0;

export interface TestUser {
  user: User;
  token: string;
  password: string;
}

export async function createUser(
  options: { rol?: Role; nombre?: string; email?: string; password?: string; verificado?: boolean } = {}
): Promise<TestUser> {
  sequence += 1;
  const password = options.password ?? 'Clave123!';
  const user = await User.create({
    nombre: options.nombre ?? `Usuario ${sequence}`,
    email: options.email ?? `usuario${sequence}@test.com`,
    password,
    rol: options.rol ?? 'usuario',
    // Las cuentas de los tests ya confirmaron su correo, salvo que el test diga lo contrario.
    emailVerificadoAt: options.verificado === false ? null : new Date()
  });

  return { user, token: generarToken(user), password };
}

export function createAdmin(): Promise<TestUser> {
  return createUser({ rol: 'admin', nombre: 'Admin' });
}

/** Catálogo global mínimo: dos grupos y dos ejercicios. */
export async function createGlobalCatalog() {
  const piernas = await MuscleGroup.create({ nombre: 'Piernas', userId: null });
  const pecho = await MuscleGroup.create({ nombre: 'Pecho', userId: null });
  const sentadilla = await Exercise.create({ nombre: 'Sentadilla', dificultad: 'intermedio', userId: null });
  const banca = await Exercise.create({ nombre: 'Press de banca', dificultad: 'intermedio', userId: null });

  await ExerciseMuscleGroup.bulkCreate([
    { exerciseId: sentadilla.id, muscleGroupId: piernas.id },
    { exerciseId: banca.id, muscleGroupId: pecho.id }
  ]);

  return { piernas, pecho, sentadilla, banca };
}

export async function createWorkout(
  token: string,
  body: Record<string, unknown>
) {
  const response = await api().post('/api/workouts').set(bearer(token)).send(body);

  if (response.status !== 201) {
    throw new Error(`No se pudo crear el entrenamiento: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.workout;
}
