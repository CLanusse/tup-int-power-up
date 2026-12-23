import crypto from 'node:crypto';
import { UserToken, UserTokenType } from '../models/UserToken';

/** Hash con el que se guardan códigos y tokens: el valor real solo viaja por correo. */
export function hashToken(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** Código numérico de 6 dígitos para verificar el correo. */
export function generateNumericCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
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

