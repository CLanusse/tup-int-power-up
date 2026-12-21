import { Op } from 'sequelize';
import { User } from '../models';
import {
  ChangePasswordBody,
  LoginRequestBody,
  RegisterRequestBody,
  UpdateProfileBody
} from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { generarToken } from '../middlewares/auth.middleware';

async function ensureEmailAvailable(email: string, excludeUserId?: number) {
  const existing = await User.findOne({
    where: {
      email,
      ...(excludeUserId ? { id: { [Op.ne]: excludeUserId } } : {})
    }
  });

  if (existing) {
    throw new AppError('El email ya esta registrado', 409);
  }
}

async function getUserOrFail(userId: number) {
  const user = await User.findByPk(userId);

  if (!user) {
    throw new AppError('Usuario no encontrado', 404);
  }

  return user;
}

export async function registerUser(data: RegisterRequestBody) {
  await ensureEmailAvailable(data.email);

  // El rol nunca se toma del body: toda cuenta nueva es "usuario".
  const user = await User.create({
    nombre: data.nombre,
    email: data.email,
    password: data.password,
    rol: 'usuario'
  });

  return {
    message: 'Usuario registrado exitosamente',
    user,
    token: generarToken(user)
  };
}

export async function loginUser(data: LoginRequestBody) {
  const user = await User.findOne({ where: { email: data.email } });

  if (!user || !(await user.validarPassword(data.password))) {
    throw new AppError('Credenciales invalidas', 401);
  }

  return {
    message: 'Login exitoso',
    user,
    token: generarToken(user)
  };
}

export async function getProfile(userId: number) {
  const user = await getUserOrFail(userId);
  return { user };
}

/** Actualiza nombre y/o email. Devuelve un token nuevo porque el email viaja en él. */
export async function updateProfile(userId: number, data: UpdateProfileBody) {
  const user = await getUserOrFail(userId);

  if (data.email !== undefined && data.email !== user.email) {
    await ensureEmailAvailable(data.email, userId);
  }

  await user.update({
    nombre: data.nombre ?? user.nombre,
    email: data.email ?? user.email
  });

  return {
    message: 'Perfil actualizado exitosamente',
    user,
    token: generarToken(user)
  };
}

/**
 * Cambia la contraseña verificando la actual.
 * Responde 400 (y no 401) ante una contraseña incorrecta para no cerrar la sesión del cliente.
 */
export async function changePassword(userId: number, data: ChangePasswordBody) {
  const user = await getUserOrFail(userId);

  if (!(await user.validarPassword(data.passwordActual))) {
    throw new AppError('La password actual es incorrecta', 400);
  }

  if (data.passwordActual === data.passwordNueva) {
    throw new AppError('La nueva password debe ser distinta de la actual', 400);
  }

  user.password = data.passwordNueva;
  await user.save();

  return { message: 'Password actualizada exitosamente' };
}
