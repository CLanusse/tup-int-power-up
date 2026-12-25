import crypto from 'node:crypto';
import { Op } from 'sequelize';
import { UserToken, UserTokenType } from '../models/UserToken';

/** Hash con el que se guardan códigos y tokens: el valor real solo viaja por correo. */
export function hashToken(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** Código numérico de 6 dígitos para verificar el correo. */
export function generateNumericCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/** Token aleatorio para el link de recuperación de contraseña. */
export function generateLinkToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/** Crea un token nuevo e invalida los anteriores del mismo tipo que no se usaron. */
export async function issueToken(userId: number, tipo: UserTokenType, value: string, minutes: number) {
  const now = new Date();

  await UserToken.update({ usedAt: now }, { where: { userId, tipo, usedAt: null } });

  return UserToken.create({
    userId,
    tipo,
    tokenHash: hashToken(value),
    expiresAt: new Date(now.getTime() + minutes * 60 * 1000)
  });
}

/** Último token sin usar de ese tipo (puede estar vencido: lo decide quien llama). */
export function findPendingToken(userId: number, tipo: UserTokenType) {
  return UserToken.findOne({
    where: { userId, tipo, usedAt: null },
    order: [['createdAt', 'DESC']]
  });
}

/** Token de recuperación vigente a partir del valor que llegó en el link. */
export function findValidLinkToken(value: string, tipo: UserTokenType) {
  return UserToken.findOne({
    where: { tokenHash: hashToken(value), tipo, usedAt: null, expiresAt: { [Op.gt]: new Date() } }
  });
}

