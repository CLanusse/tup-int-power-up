/**
 * Se ejecuta en el build de Vercel (npm run vercel-build).
 *
 * Solo en el deploy de producción aplica las migraciones y los seeders pendientes
 * sobre Neon. Usa la conexión directa (DATABASE_URL_UNPOOLED): el pooler de Neon no
 * es adecuado para migraciones. Los previews no tocan la base de producción.
 *
 * Los seeders quedan registrados en "SequelizeData", así que un nuevo deploy no
 * duplica datos.
 */
const { execSync } = require('node:child_process');

if (process.env.VERCEL_ENV !== 'production') {
  console.log(`Migraciones omitidas (VERCEL_ENV=${process.env.VERCEL_ENV || 'local'}).`);
  process.exit(0);
}

const databaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('Falta DATABASE_URL_UNPOOLED (o DATABASE_URL) para migrar la base de producción.');
  process.exit(1);
}

const options = {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'production', DATABASE_URL: databaseUrl }
};

execSync('npx sequelize-cli db:migrate', options);
execSync('npx sequelize-cli db:seed:all', options);
