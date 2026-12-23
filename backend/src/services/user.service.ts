import { col, fn } from 'sequelize';
import { User, Workout } from '../models';
import { AuthUser, Role } from '../types/auth.types';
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