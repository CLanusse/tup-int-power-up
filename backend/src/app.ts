import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import routes from './routes';
import { getCorsOrigins, isTestEnvironment } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';

const app = express();

// Render y Vercel están detrás de un proxy: necesario para que el rate limit
// identifique correctamente la IP del cliente.
app.set('trust proxy', 1);

app.use(
  cors({
    origin: getCorsOrigins(),
    credentials: true
  })
);

app.use(helmet());

if (!isTestEnvironment()) {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    message: 'Backend funcionando'
  });
});

app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
