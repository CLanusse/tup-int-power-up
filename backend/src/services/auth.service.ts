import { Op } from 'sequelize';
import { getFrontendUrl } from '../config/env';
import { User } from '../models';
import {
  ChangePasswordBody,
  EmailRequestBody,
  LoginRequestBody,
  RegisterRequestBody,
  ResetPasswordBody,
  UpdateProfileBody,
  VerifyEmailBody
} from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { generarToken } from '../middlewares/auth.middleware';
import { passwordResetEmail, sendEmail, verificationEmail } from './email.service';
import {
  findPendingToken,
  findValidLinkToken,
  generateLinkToken,
  generateNumericCode,
  hashToken,
  issueToken
} from './userToken.service';

export const VERIFICATION_CODE_MINUTES = 15;
export const VERIFICATION_MAX_ATTEMPTS = 5;
export const VERIFICATION_RESEND_SECONDS = 60;
export const PASSWORD_RESET_MINUTES = 30;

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

/** Genera un código de verificación nuevo y lo envía por correo. */
async function sendVerificationCode(user: User): Promise<void> {
  const codigo = generateNumericCode();
  await issueToken(user.id, 'verificacion', codigo, VERIFICATION_CODE_MINUTES);
  await sendEmail(verificationEmail(user.email, user.nombre, codigo, VERIFICATION_CODE_MINUTES));
}

/**
 * Crea la cuenta sin verificar y envía el código por correo. No devuelve token:
 * la sesión empieza recién cuando se confirma el código (POST /auth/verify-email).
 */
export async function registerUser(data: RegisterRequestBody) {
  await ensureEmailAvailable(data.email);

  // El rol nunca se toma del body: toda cuenta nueva es "usuario".
  const user = await User.create({
    nombre: data.nombre,
    email: data.email,
    password: data.password,
    rol: 'usuario',
    emailVerificadoAt: null
  });

  await sendVerificationCode(user);

  return {
    message: 'Te enviamos un código de verificación por correo',
    email: user.email,
    requiereVerificacion: true
  };
}

export async function loginUser(data: LoginRequestBody) {
  const user = await User.findOne({ where: { email: data.email } });

  if (!user || !(await user.validarPassword(data.password))) {
    throw new AppError('Credenciales invalidas', 401);
  }

  if (!user.verificado) {
    throw new AppError('Tenés que verificar tu email antes de iniciar sesión', 403, 'EMAIL_NOT_VERIFIED');
  }

  return {
    message: 'Login exitoso',
    user,
    token: generarToken(user)
  };
}

/** Confirma el código de 6 dígitos. Si es correcto verifica la cuenta e inicia la sesión. */
export async function verifyEmail(data: VerifyEmailBody) {
  const user = await User.findOne({ where: { email: data.email } });

  if (!user) {
    throw new AppError('El código es incorrecto', 400);
  }

  if (user.verificado) {
    throw new AppError('La cuenta ya está verificada: iniciá sesión', 400, 'EMAIL_ALREADY_VERIFIED');
  }

  const pending = await findPendingToken(user.id, 'verificacion');

  if (!pending || pending.expiresAt.getTime() < Date.now()) {
    throw new AppError('El código venció. Pedí uno nuevo.', 400, 'CODE_EXPIRED');
  }

  if (pending.intentos >= VERIFICATION_MAX_ATTEMPTS) {
    throw new AppError('Demasiados intentos. Pedí un código nuevo.', 400, 'CODE_EXPIRED');
  }

  if (pending.tokenHash !== hashToken(data.codigo)) {
    await pending.increment('intentos');
    throw new AppError('El código es incorrecto', 400);
  }

  const now = new Date();
  await pending.update({ usedAt: now });
  await user.update({ emailVerificadoAt: now });

  return {
    message: 'Cuenta verificada',
    user,
    token: generarToken(user)
  };
}

/**
 * Reenvía el código. Responde siempre lo mismo, exista o no la cuenta, para no revelar
 * qué emails están registrados. Entre un envío y otro hay que esperar un minuto.
 */
export async function resendVerification(data: EmailRequestBody) {
  const user = await User.findOne({ where: { email: data.email } });

  if (user && !user.verificado) {
    const pending = await findPendingToken(user.id, 'verificacion');
    const waitMs = VERIFICATION_RESEND_SECONDS * 1000;

    if (!pending || Date.now() - pending.createdAt.getTime() >= waitMs) {
      await sendVerificationCode(user);
    }
  }

  return { message: 'Si la cuenta existe y no está verificada, te enviamos un código nuevo' };
}

/**
 * Envía el link para restablecer la contraseña. Responde siempre lo mismo, exista o no
 * la cuenta. El link vence a los 30 minutos y sirve una sola vez.
 */
export async function forgotPassword(data: EmailRequestBody) {
  const user = await User.findOne({ where: { email: data.email } });

  if (user) {
    const token = generateLinkToken();
    await issueToken(user.id, 'recuperacion', token, PASSWORD_RESET_MINUTES);
    const link = `${getFrontendUrl()}/restablecer?token=${token}`;
    await sendEmail(passwordResetEmail(user.email, user.nombre, link, PASSWORD_RESET_MINUTES));
  }

  return { message: 'Si el email está registrado, te enviamos un link para restablecer la contraseña' };
}

/** Cambia la contraseña con el token del link. Usarlo también confirma el correo. */
export async function resetPassword(data: ResetPasswordBody) {
  const pending = await findValidLinkToken(data.token, 'recuperacion');
  const user = pending ? await User.findByPk(pending.userId) : null;

  if (!pending || !user) {
    throw new AppError('El link para restablecer la contraseña venció o ya se usó', 400, 'TOKEN_INVALID');
  }

  const now = new Date();
  user.password = data.password;
  user.emailVerificadoAt = user.emailVerificadoAt ?? now;
  await user.save();
  await pending.update({ usedAt: now });

  return { message: 'Contraseña actualizada. Ya podés iniciar sesión.' };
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
