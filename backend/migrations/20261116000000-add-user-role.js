'use strict';

/**
 * Agrega el rol de usuario.
 *   usuario -> gestiona sus recursos personales.
 *   admin   -> además administra el catálogo global y los roles.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'users',
        'rol',
        {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: 'usuario'
        },
        { transaction }
      );

      await queryInterface.addConstraint('users', {
        fields: ['rol'],
        type: 'check',
        name: 'users_rol_check',
        where: { rol: ['usuario', 'admin'] },
        transaction
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeConstraint('users', 'users_rol_check', { transaction });
      await queryInterface.removeColumn('users', 'rol', { transaction });
    });
  }
};
