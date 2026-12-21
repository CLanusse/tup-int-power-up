'use strict';

/**
 * Evita que borrar un ejercicio o una rutina elimine en cascada el historial.
 *
 * Antes:
 *   exercises -> workout_sets                 ON DELETE CASCADE (se perdían series registradas)
 *   exercises -> workout_template_exercises   ON DELETE CASCADE
 *   workout_templates -> scheduled_workouts   ON DELETE CASCADE (se vaciaban los planes)
 *
 * Ahora esas relaciones usan NO ACTION: la base rechaza el borrado mientras
 * existan registros que dependen del recurso. La API valida antes y responde 409.
 * Se usa NO ACTION (y no RESTRICT) para que el borrado en cascada de un usuario,
 * que elimina todo lo suyo en una misma sentencia, siga funcionando.
 */

const RELATIONS = [
  { table: 'workout_sets', column: 'exerciseId', references: 'exercises' },
  { table: 'workout_template_exercises', column: 'exerciseId', references: 'exercises' },
  { table: 'scheduled_workouts', column: 'workoutTemplateId', references: 'workout_templates' }
];

async function findForeignKeyNames(queryInterface, table, column, transaction) {
  const rows = await queryInterface.sequelize.query(
    `
      SELECT tc.constraint_name AS name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
       AND tc.table_schema = kcu.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name = :table
        AND kcu.column_name = :column
    `,
    {
      replacements: { table, column },
      type: queryInterface.sequelize.QueryTypes.SELECT,
      transaction
    }
  );

  return rows.map((row) => row.name);
}

async function replaceForeignKey(queryInterface, relation, onDelete, transaction) {
  const names = await findForeignKeyNames(queryInterface, relation.table, relation.column, transaction);

  for (const name of names) {
    await queryInterface.removeConstraint(relation.table, name, { transaction });
  }

  await queryInterface.addConstraint(relation.table, {
    fields: [relation.column],
    type: 'foreign key',
    name: `${relation.table}_${relation.column}_fkey`,
    references: { table: relation.references, field: 'id' },
    onUpdate: 'CASCADE',
    onDelete,
    transaction
  });
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const relation of RELATIONS) {
        await replaceForeignKey(queryInterface, relation, 'NO ACTION', transaction);
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const relation of RELATIONS) {
        await replaceForeignKey(queryInterface, relation, 'CASCADE', transaction);
      }
    });
  }
};
