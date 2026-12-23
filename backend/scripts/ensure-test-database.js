/**
 * Crea la base de tests (<DB_NAME>_test) si todavía no existe.
 * La usan los tests de integración (globalSetup) y los e2e (npm run e2e:prepare).
 */
const { Client } = require('pg');

async function ensureTestDatabase() {
  const testDatabase = `${process.env.DB_NAME || 'app_database'}_test`;
  const connection = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'app_user',
    password: process.env.DB_PASSWORD || 'app_password'
  };

  const client = new Client({ ...connection, database: 'postgres' });

  try {
    await client.connect();
  } catch (error) {
    throw new Error(
      `No se pudo conectar a PostgreSQL en ${connection.host}:${connection.port}. ` +
      'Levantá la base con "docker compose up -d database". ' +
      `Detalle: ${error.message}`
    );
  }

  try {
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [testDatabase]);

    if (exists.rowCount === 0) {
      await client.query(`CREATE DATABASE "${testDatabase}"`);
      console.log(`Base ${testDatabase} creada.`);
    }
  } finally {
    await client.end();
  }

  return testDatabase;
}

module.exports = { ensureTestDatabase };

if (require.main === module) {
  ensureTestDatabase().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
