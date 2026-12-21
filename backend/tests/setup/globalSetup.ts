import { execSync } from 'node:child_process';
import path from 'node:path';
const { ensureTestDatabase } = require('../../scripts/ensure-test-database');

/**
 * Prepara la base de integración una sola vez por ejecución:
 * 1. crea app_database_test si no existe;
 * 2. revierte y vuelve a aplicar todas las migraciones (prueba también los "down").
 *
 * Usa las mismas variables que el backend (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME).
 */
export default async function setup(): Promise<void> {
  await ensureTestDatabase();

  const options = {
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env, NODE_ENV: 'test', DATABASE_URL: '' },
    stdio: 'pipe' as const
  };

  execSync('npx sequelize-cli db:migrate:undo:all', options);
  execSync('npx sequelize-cli db:migrate', options);
}
