import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env';
import { User } from '../models';
import { Role, TokenPayload } from '../types/auth.types';

const TOKEN_EXPIRATION = '24h';

export function generarToken(user: Pick<TokenPayload, 'id' | 'email' | 'rol'>): string {
  return jwt.sign(
    { id: user.id, email: user.email, rol: user.rol },
    getJwtSecret(),
    { expiresIn: TOKEN_EXPIRATION }
  );
}

function readBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return null;
  }

  const [scheme, token] = authHeader.split(' ');
  return scheme === 'Bearer' && token ? token : '';
}

/**
 * Verifica el JWT y carga el usuario desde la base.
 * Leer el rol desde la base (y no solo del token) hace que un cambio de rol
 * o la eliminación de la cuenta tengan efecto inmediato.
 */
export async function verificarToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = readBearerToken(req);

  if (token === null) {
    res.status(401).json({ error: 'Token no proporcionado' });
    return;
  }

  if (!token) {
    res.status(401).json({ error: 'Formato de token invalido' });
    return;
  }

  let userId: number;

  try {
    const decoded = jwt.verify(token, getJwtSecret());

    if (typeof decoded === 'string' || !decoded.id) {
      res.status(401).json({ error: 'Token invalido' });
      return;
    }

    userId = Number(decoded.id);
  } catch {
    res.status(401).json({ error: 'Token invalido o expirado' });
    return;
  }

  try {
    const user = await User.findByPk(userId, { attributes: ['id', 'email', 'rol'] });

    if (!user) {
      res.status(401).json({ error: 'La cuenta asociada al token ya no existe' });
      return;
    }

    req.user = { id: user.id, email: user.email, rol: user.rol };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Usuario no autenticado' });
      return;
    }

    if (!roles.includes(req.user.rol)) {
      res.status(403).json({ error: 'No tenés permisos para realizar esta acción' });
      return;
    }

    next();
  };
}
