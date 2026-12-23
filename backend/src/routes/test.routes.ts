import { Router } from 'express';
import { getLastEmailTo } from '../services/email.service';

/**
 * Rutas de apoyo para los tests end-to-end. Solo se montan con NODE_ENV=test
 * (npm run start:e2e): nunca existen en desarrollo ni en producción.
 *
 * GET /api/test/last-email?to=<email> devuelve el último correo enviado a esa dirección,
 * para que Playwright lea el código de verificación o el link de recuperación.
 */
const router = Router();

router.get('/last-email', (req, res) => {
  const to = typeof req.query.to === 'string' ? req.query.to : '';
  const email = getLastEmailTo(to);

  if (!email) {
    res.status(404).json({ error: 'No hay correos para esa dirección' });
    return;
  }

  res.json({ email });
});

export default router;
