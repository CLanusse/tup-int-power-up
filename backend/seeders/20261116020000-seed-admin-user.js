'use strict';

const bcrypt = require('bcryptjs');

/**
 * Crea (o promueve) la cuenta administradora.
 *
 * Variables opcionales:
 *   ADMIN_EMAIL     (por defecto admin@powerup.com)
 *   ADMIN_PASSWORD  (por defecto Admin1234! fuera de producción)
 *
 * En producción, si ADMIN_PASSWORD no está definida, no se crea la cuenta:
 * así no queda publicada una contraseña conocida.
 */

const DEFAULT_ADMIN_EMAIL = 'admin@powerup.com';
const DEFAULT_ADMIN_PASSWORD = 'Admin1234!';

function getAdminCredentials() {
  const email = (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (password) {
    return { email, password };
  }

  if (process.env.NODE_ENV === 'production') {
    return null;
  }

  return { email, password: DEFAULT_ADMIN_PASSWORD };
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const credentials = getAdminCredentials();

    if (!credentials) {
      console.warn('ADMIN_PASSWORD no definida: se omite la creación de la cuenta administradora.');
      return;
    }

    const passwordHash = await bcrypt.hash(credentials.password, 10);

    // Si la cuenta ya existe solo se asegura el rol: no se pisa una contraseña cambiada.
    await queryInterface.sequelize.query(
      `
        INSERT INTO "users" ("nombre", "email", "password", "rol", "emailVerificadoAt", "createdAt", "updatedAt")
        VALUES (:nombre, :email, :password, 'admin', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT ("email")
        DO UPDATE SET
          "rol" = 'admin',
          "emailVerificadoAt" = COALESCE("users"."emailVerificadoAt", CURRENT_TIMESTAMP),
          "updatedAt" = CURRENT_TIMESTAMP
      `,
      {
        replacements: {
          nombre: 'Administrador PowerUp',
          email: credentials.email,
          password: passwordHash
        }
      }
    );
  },

  async down(queryInterface) {
    const email = (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
    await queryInterface.bulkDelete('users', { email });
  }
};
