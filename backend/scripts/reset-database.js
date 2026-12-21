/**
 * Vacía la base del entorno actual (NODE_ENV) borrando y recreando el esquema "public".
 *
 * Se borran también las tablas de control de sequelize-cli (SequelizeMeta y
 * SequelizeData): después de esto, "db:setup" vuelve a aplicar todas las migraciones
 * y todos los seeders desde cero. Lo usan "npm run db:reset" y "npm run e2e:prepare".
 *
 * Nunca corre en producción.
 */
require('dotenv').config();
const { Sequelize } = require('sequelize');
const configs = require('../config/config');

async function resetDatabase() {
  const env = process.env.NODE_ENV || 'development';

  if (env === 'production') {
    throw new Error('reset-database no se ejecuta en producción.');
  }

  const config = configs[env];
  const options = { ...config, logging: false };
  const sequelize = config.use_env_variable
    ? new Sequelize(process.env[config.use_env_variable], options)
    : new Sequelize(config.database, config.username, config.password, options);

  try {
    await sequelize.query('DROP SCHEMA IF EXISTS public CASCADE');
    await sequelize.query('CREATE SCHEMA public');
    console.log(`Base "${config.database}" vacía (${env}).`);
  } finally {
    await sequelize.close();
  }
}

resetDatabase().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
