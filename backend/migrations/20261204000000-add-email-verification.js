'use strict';

/**
 * Verificación de correo y recuperación de contraseña.
 *
 * users.emailVerificadoAt: fecha en que la cuenta confirmó su correo (null = sin verificar).
 *   Las cuentas que ya existían quedan verificadas.
 *
 * user_tokens: códigos de verificación y links de recuperación. Se guarda solo el hash
 *   (SHA-256) del código o del token, nunca el valor que viaja por correo.
 *   tipo: verificacion | recuperacion.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'users',
        'emailVerificadoAt',
        { type: Sequelize.DATE, allowNull: true },
        { transaction }
      );

      await queryInterface.sequelize.query('UPDATE "users" SET "emailVerificadoAt" = "createdAt"', { transaction });

      await queryInterface.createTable(
        'user_tokens',
        {
          id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
          userId: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'users', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE'
          },
          tipo: { type: Sequelize.STRING(20), allowNull: false },
          tokenHash: { type: Sequelize.STRING(128), allowNull: false },
          expiresAt: { type: Sequelize.DATE, allowNull: false },
          usedAt: { type: Sequelize.DATE, allowNull: true },
          intentos: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          createdAt: { type: Sequelize.DATE, allowNull: false },
          updatedAt: { type: Sequelize.DATE, allowNull: false }
        },
        { transaction }
      );

      await queryInterface.addConstraint('user_tokens', {
        fields: ['tipo'],
        type: 'check',
        name: 'user_tokens_tipo_check',
        where: { tipo: ['verificacion', 'recuperacion'] },
        transaction
      });

      await queryInterface.addIndex('user_tokens', ['userId', 'tipo'], {
        name: 'user_tokens_user_id_tipo_index',
        transaction
      });

      await queryInterface.addIndex('user_tokens', ['tokenHash'], {
        name: 'user_tokens_token_hash_index',
        transaction
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('user_tokens', { transaction });
      await queryInterface.removeColumn('users', 'emailVerificadoAt', { transaction });
    });
  }
};
