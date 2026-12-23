/**
 * Entrada de la API en Vercel.
 *
 * En Vercel no hay un proceso que quede escuchando: cada request ejecuta una función.
 * Por eso se exporta la app de Express sin llamar a app.listen (eso queda en
 * src/server.ts, que es lo que se usa en local y en Docker). vercel.json redirige
 * todas las rutas a esta función.
 */
import app from '../src/app';

export default app;
