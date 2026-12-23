'use strict';

/**
 * Cuentas de demostración (ver docs/datos-de-prueba.md).
 *
 * - Un segundo admin, para probar que siempre quede al menos uno.
 * - Lucía, con actividad y recursos privados propios (los carga el seeder de historial).
 * - Cuentas sin actividad, con nombres con tilde, para buscar, editar, borrar y exportar
 *   en Usuarios. Dos quedan sin verificar.
 *
 * Todas usan la contraseña Powerup1234! y el dominio reservado example.com, que nunca
 * recibe correos. Si una cuenta ya existe no se pisa: lo que se haya cambiado durante
 * una prueba se conserva.
 */
const bcrypt = require('bcryptjs');

const PASSWORD = 'Powerup1234!';

const accounts = [
  { nombre: 'Coordinación PowerUp', email: 'coordinacion@example.com', rol: 'admin', diasDesdeAlta: 120 },
  { nombre: 'Lucía Fernández', email: 'lucia.fernandez@example.com', diasDesdeAlta: 75 },
  { nombre: 'Martín Gómez', email: 'martin.gomez@example.com', diasDesdeAlta: 64 },
  { nombre: 'Sofía Núñez', email: 'sofia.nunez@example.com', diasDesdeAlta: 51 },
  { nombre: 'Joaquín Pérez', email: 'joaquin.perez@example.com', diasDesdeAlta: 40 },
  { nombre: 'Valentina López', email: 'valentina.lopez@example.com', diasDesdeAlta: 33 },
  { nombre: 'Tomás Ramírez', email: 'tomas.ramirez@example.com', diasDesdeAlta: 21 },
  { nombre: 'Camila Díaz', email: 'camila.diaz@example.com', diasDesdeAlta: 12 },
  { nombre: 'Agustín Benítez', email: 'agustin.benitez@example.com', diasDesdeAlta: 3, verificada: false },
  { nombre: 'Florencia Sosa', email: 'florencia.sosa@example.com', diasDesdeAlta: 1, verificada: false }
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  accounts,

  async up(queryInterface) {
    const password = await bcrypt.hash(PASSWORD, 10);

    for (const account of accounts) {
      const alta = new Date(Date.now() - account.diasDesdeAlta * 24 * 60 * 60 * 1000);

      await queryInterface.sequelize.query(
        `
          INSERT INTO "users" (
            "nombre", "email", "password", "rol", "emailVerificadoAt", "createdAt", "updatedAt"
          )
          VALUES (:nombre, :email, :password, :rol, :verificadoAt, :alta, :alta)
          ON CONFLICT ("email") DO NOTHING;
        `,
        {
          replacements: {
            nombre: account.nombre,
            email: account.email,
            password,
            rol: account.rol || 'usuario',
            verificadoAt: account.verificada === false ? null : alta,
            alta
          }
        }
      );
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { email: accounts.map((account) => account.email) });
  }
};
