import { Op, col, fn } from 'sequelize';
import { User, Workout } from '../models';
import { AuthUser, Role } from '../types/auth.types';
import { CreateUserBody, UpdateUserBody } from '../types/user.types';
import { AppError } from '../utils/AppError';

/**
 * Administración de cuentas (solo admin).
 * Expone datos de cuenta y la cantidad de entrenamientos, nunca su contenido.
 */

function serialize(user: User) {
  const workoutCount = user.get('workoutCount');
  return {
    ...user.toJSON(),
    workoutCount: workoutCount === undefined ? undefined : Number(workoutCount)
  };
}

/** Todas las cuentas, de la más antigua a la más reciente. */
export async function listUsers() {
  const users = await User.findAll({
    attributes: {
      exclude: ['password'],
      include: [[fn('COUNT', col('workouts.id')), 'workoutCount']]
    },
    include: [{ model: Workout, as: 'workouts', attributes: [] }],
    group: ['User.id'],
    order: [['createdAt', 'ASC']],
    subQuery: false
  });

  return { users: users.map(serialize) };
}

async function getUserOrFail(id: number) {
  const user = await User.findByPk(id);

  if (!user) {
    throw new AppError('Usuario no encontrado', 404);
  }

  return user;
}

async function ensureEmailAvailable(email: string, excludeId?: number) {
  const existing = await User.findOne({
    where: { email, ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}) }
  });

  if (existing) {
    throw new AppError('El email ya esta registrado', 409);
  }
}

/** Reglas para quitar el rol de admin: no a uno mismo y siempre queda al menos uno. */
async function assertCanChangeRole(user: User, rol: Role, currentUser: AuthUser) {
  if (user.rol !== 'admin' || rol === 'admin') {
    return;
  }

  if (user.id === currentUser.id) {
    throw new AppError('No podés quitarte tu propio rol de administrador', 400);
  }

  const adminCount = await User.count({ where: { rol: 'admin' } });

  if (adminCount <= 1) {
    throw new AppError('Debe quedar al menos un administrador', 400);
  }
}

export async function updateUserRole(targetUserId: number, rol: Role, currentUser: AuthUser) {
  const user = await getUserOrFail(targetUserId);
  await assertCanChangeRole(user, rol, currentUser);
  await user.update({ rol });

  return {
    message: 'Rol actualizado exitosamente',
    user
  };
}

export async function getUser(id: number) {
  const user = await getUserOrFail(id);
  return { user };
}

/** El admin crea la cuenta ya verificada: el alta la hizo una persona de confianza. */
export async function createUser(data: CreateUserBody) {
  await ensureEmailAvailable(data.email);

  const user = await User.create({
    nombre: data.nombre,
    email: data.email,
    password: data.password,
    rol: data.rol ?? 'usuario',
    emailVerificadoAt: new Date()
  });

  return { message: 'Usuario creado exitosamente', user };
}

export async function updateUser(id: number, data: UpdateUserBody, currentUser: AuthUser) {
  const user = await getUserOrFail(id);

  if (data.email !== undefined && data.email !== user.email) {
    await ensureEmailAvailable(data.email, id);
  }

  if (data.rol !== undefined) {
    await assertCanChangeRole(user, data.rol, currentUser);
  }

  await user.update({
    nombre: data.nombre ?? user.nombre,
    email: data.email ?? user.email,
    rol: data.rol ?? user.rol
  });

  return { message: 'Usuario actualizado exitosamente', user };
}

/** Borra la cuenta y, en cascada, todos sus datos (entrenamientos, rutinas, planes). */
export async function deleteUser(id: number, currentUser: AuthUser) {
  if (id === currentUser.id) {
    throw new AppError('No podés eliminar tu propia cuenta', 400);
  }

  const user = await getUserOrFail(id);

  if (user.rol === 'admin' && (await User.count({ where: { rol: 'admin' } })) <= 1) {
    throw new AppError('Debe quedar al menos un administrador', 400);
  }

  await user.destroy();

  return { message: 'Usuario eliminado exitosamente' };
}
