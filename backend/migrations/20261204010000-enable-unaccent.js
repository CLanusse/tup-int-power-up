'use strict';

/**
 * Habilita la extensión unaccent de PostgreSQL: las búsquedas de los listados
 * ignoran mayúsculas y acentos ("biceps" encuentra "Bíceps" y viceversa).
 * Neon la incluye; en Docker viene con la imagen oficial de Postgres.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query('CREATE EXTENSION IF NOT EXISTS unaccent');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('DROP EXTENSION IF EXISTS unaccent');
  }
};
