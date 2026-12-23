'use strict';

/**
 * Funciones compartidas por los seeders de datos de demostración.
 *
 * Esta carpeta no es un seeder: sequelize-cli solo ejecuta los archivos .js que están
 * directamente en seeders/.
 */
const { QueryTypes } = require('sequelize');

/** Lunes de la semana actual a las 18:00 UTC (15:00 en Argentina). */
function getCurrentMondayUtc(now = new Date()) {
  const day = now.getUTCDay() || 7;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day + 1, 18, 0, 0));
}

/**
 * Fecha relativa a la semana actual: weekOffset 0 es esta semana, -1 la anterior;
 * dayOffset 0 es el lunes y 6 el domingo.
 */
function weekDate(weekOffset, dayOffset = 0, now = new Date()) {
  const date = getCurrentMondayUtc(now);
  date.setUTCDate(date.getUTCDate() + weekOffset * 7 + dayOffset);
  return date;
}

/** Tres series de un ejercicio: la segunda, con una repetición menos y más esfuerzo. */
function threeSets(exerciseName, repeticiones, peso, rir, rpe) {
  return [
    { exerciseName, repeticiones, peso, rir, rpe },
    {
      exerciseName,
      repeticiones: Math.max(1, repeticiones - 1),
      peso,
      rir: Math.max(0, rir - 1),
      rpe: Math.min(10, rpe + 0.5)
    },
    { exerciseName, repeticiones, peso, rir, rpe }
  ];
}

async function getUserId(queryInterface, email, transaction) {
  const [user] = await queryInterface.sequelize.query('SELECT "id" FROM "users" WHERE "email" = :email LIMIT 1', {
    replacements: { email },
    type: QueryTypes.SELECT,
    transaction
  });

  if (!user) {
    throw new Error(`No existe la cuenta ${email}: corré antes los seeders anteriores.`);
  }

  return user.id;
}

/** Mapa nombre -> id de lo que ve un usuario: los registros globales y los suyos. */
async function getVisibleIds(queryInterface, table, userId, transaction) {
  const rows = await queryInterface.sequelize.query(
    `SELECT "id", "nombre" FROM "${table}" WHERE "userId" IS NULL OR "userId" = :userId`,
    { replacements: { userId }, type: QueryTypes.SELECT, transaction }
  );

  return new Map(rows.map((row) => [row.nombre, row.id]));
}

function requireId(map, name, what) {
  const id = map.get(name);

  if (!id) {
    throw new Error(`No se encontró ${what} "${name}"`);
  }

  return id;
}

/** INSERT de una fila que devuelve su id. */
async function insertRow(queryInterface, table, row, transaction) {
  const columns = Object.keys(row);
  const [rows] = await queryInterface.sequelize.query(
    `INSERT INTO "${table}" (${columns.map((column) => `"${column}"`).join(', ')})
     VALUES (${columns.map((column) => `:${column}`).join(', ')})
     RETURNING "id"`,
    { replacements: row, transaction }
  );

  return rows[0].id;
}

/**
 * Inserta un entrenamiento con sus series. Las series se ubican por nombre de
 * ejercicio entre los que ve el usuario.
 */
async function insertWorkout(queryInterface, workout, { userId, exerciseIds }, transaction) {
  const workoutId = await insertRow(
    queryInterface,
    'workouts',
    {
      timestamp: workout.timestamp,
      nombre: workout.nombre,
      userId,
      grupoMuscularEtiqueta: workout.grupoMuscularEtiqueta || null,
      workoutTemplateId: workout.workoutTemplateId || null,
      scheduledWorkoutId: workout.scheduledWorkoutId || null,
      createdAt: workout.timestamp,
      updatedAt: workout.timestamp
    },
    transaction
  );

  await queryInterface.bulkInsert(
    'workout_sets',
    workout.sets.map((set) => ({
      repeticiones: set.repeticiones,
      peso: set.peso,
      rir: set.rir,
      rpe: set.rpe,
      exerciseId: requireId(exerciseIds, set.exerciseName, 'el ejercicio'),
      workoutId,
      createdAt: workout.timestamp,
      updatedAt: workout.timestamp
    })),
    { transaction }
  );

  return workoutId;
}

module.exports = {
  getCurrentMondayUtc,
  weekDate,
  threeSets,
  getUserId,
  getVisibleIds,
  requireId,
  insertRow,
  insertWorkout
};
