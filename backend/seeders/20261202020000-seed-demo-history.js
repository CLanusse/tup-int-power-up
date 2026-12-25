'use strict';

/**
 * Historial ampliado (ver docs/datos-de-prueba.md).
 *
 * Demo: las 18 sesiones del plan anterior "Fuerza base 6 semanas" (semanas -9 a -4) y
 * 6 entrenamientos libres los sábados. Sumados a los del plan global en curso
 * (semanas -3 a la actual), la demo tiene unos 35 entrenamientos en 10 semanas, con
 * cargas que suben: el Historial pagina y Progreso muestra una tendencia.
 *
 * Lucía: 2 entrenamientos por semana durante las últimas 6 semanas, con su rutina privada.
 *
 * Las fechas se calculan desde el día en que corre el seeder. Para refrescarlas:
 *   npx sequelize-cli db:seed:undo --seed 20261202020000-seed-demo-history.js
 *   npx sequelize-cli db:seed --seed 20261202020000-seed-demo-history.js
 */
const { QueryTypes } = require('sequelize');
const {
  getUserId,
  getVisibleIds,
  insertWorkout,
  requireId,
  threeSets,
  weekDate
} = require('./lib/demo-helpers');

const DEMO_EMAIL = 'demo@powerup.com';
const LUCIA_EMAIL = 'lucia.fernandez@example.com';
const PREVIOUS_PROGRAM = 'Fuerza base 6 semanas';
const PREVIOUS_PREFIX = 'Fuerza base - ';
const FREE_PREFIX = 'Libre - ';
const LUCIA_PREFIX = 'Lucía - ';

// Cargas del plan anterior. El plan global en curso arranca en sentadilla 70 kg, así
// que el progreso completo va de 60 a 80 kg. La semana 6 es de descarga.
const previousLoads = [
  { sentadilla: 60, pesoMuerto: 70, pressBanca: 45, remo: 32.5, pressMilitar: 25, rir: 3, rpe: 7 },
  { sentadilla: 62.5, pesoMuerto: 72.5, pressBanca: 47.5, remo: 35, pressMilitar: 25, rir: 3, rpe: 7.5 },
  { sentadilla: 65, pesoMuerto: 75, pressBanca: 50, remo: 35, pressMilitar: 27.5, rir: 2, rpe: 8 },
  { sentadilla: 67.5, pesoMuerto: 77.5, pressBanca: 50, remo: 37.5, pressMilitar: 27.5, rir: 2, rpe: 8 },
  { sentadilla: 70, pesoMuerto: 80, pressBanca: 52.5, remo: 40, pressMilitar: 30, rir: 1, rpe: 9 },
  { sentadilla: 57.5, pesoMuerto: 65, pressBanca: 42.5, remo: 30, pressMilitar: 22.5, rir: 4, rpe: 6 }
];

function previousProgramWorkouts() {
  return previousLoads.flatMap((load, index) => {
    const week = index + 1;
    const weekOffset = index - 9;

    return [
      {
        week,
        order: 1,
        nombre: `${PREVIOUS_PREFIX}Semana ${week} - Full body`,
        timestamp: weekDate(weekOffset, 0),
        grupoMuscularEtiqueta: 'Cuerpo completo',
        sets: [
          ...threeSets('Sentadilla', 8, load.sentadilla, load.rir, load.rpe),
          ...threeSets('Flexiones', 12, 0, load.rir, load.rpe),
          ...threeSets('Remo con barra', 10, load.remo, load.rir, load.rpe),
          ...threeSets('Plancha', 1, 0, load.rir, load.rpe)
        ]
      },
      {
        week,
        order: 2,
        nombre: `${PREVIOUS_PREFIX}Semana ${week} - Tren superior`,
        timestamp: weekDate(weekOffset, 2),
        grupoMuscularEtiqueta: 'Tren superior',
        sets: [
          ...threeSets('Press de banca', 6, load.pressBanca, load.rir, load.rpe),
          ...threeSets('Remo con barra', 8, load.remo, load.rir, load.rpe),
          ...threeSets('Press militar', 8, load.pressMilitar, load.rir, load.rpe),
          ...threeSets('Dominadas', 6, 0, load.rir, load.rpe)
        ]
      },
      {
        week,
        order: 3,
        nombre: `${PREVIOUS_PREFIX}Semana ${week} - Piernas`,
        timestamp: weekDate(weekOffset, 4),
        grupoMuscularEtiqueta: 'Piernas',
        sets: [
          ...threeSets('Sentadilla', 8, load.sentadilla, load.rir, load.rpe),
          ...threeSets('Peso muerto', 6, load.pesoMuerto, load.rir, load.rpe),
          ...threeSets('Zancadas', 12, 16 + index * 2, load.rir, load.rpe),
          ...threeSets('Plancha', 1, 0, load.rir, load.rpe)
        ]
      }
    ];
  });
}

// Entrenamientos sin plan, los sábados. Algunos se registraron desde una rutina personal.
function freeWorkouts() {
  const brazos = (weekOffset, curl) => ({
    nombre: `${FREE_PREFIX}Brazos express`,
    templateName: 'Brazos express',
    timestamp: weekDate(weekOffset, 5),
    grupoMuscularEtiqueta: 'Brazos',
    sets: [
      ...threeSets('Curl de biceps', 12, curl, 2, 8),
      ...threeSets('Curl martillo', 12, curl - 2, 2, 8),
      ...threeSets('Extension de triceps', 12, curl + 3, 2, 8)
    ]
  });
  const empuje = (weekOffset, banca) => ({
    nombre: `${FREE_PREFIX}Empuje`,
    templateName: 'Empuje',
    timestamp: weekDate(weekOffset, 5),
    grupoMuscularEtiqueta: 'Tren superior',
    sets: [
      ...threeSets('Press de banca', 8, banca, 2, 8),
      ...threeSets('Press militar', 10, banca - 25, 2, 8),
      ...threeSets('Elevaciones laterales', 15, 8, 2, 8)
    ]
  });
  const cardio = (weekOffset) => ({
    nombre: `${FREE_PREFIX}Cardio y core`,
    templateName: null,
    timestamp: weekDate(weekOffset, 5),
    grupoMuscularEtiqueta: 'Cardio',
    sets: [...threeSets('Burpees', 15, 0, 2, 8), ...threeSets('Plancha', 1, 0, 2, 7)]
  });

  return [brazos(-8, 10), cardio(-6), empuje(-4, 50), brazos(-3, 12), cardio(-2), empuje(-1, 55)];
}

function luciaWorkouts(now) {
  return Array.from({ length: 6 }, (_, index) => {
    const weekOffset = index - 5;
    const progress = index * 2.5;

    return [
      {
        nombre: `${LUCIA_PREFIX}Espalda`,
        templateName: 'Espalda de Lucía',
        timestamp: weekDate(weekOffset, 1),
        grupoMuscularEtiqueta: 'Espalda',
        sets: [
          ...threeSets('Remo en polea baja', 12, 30 + progress, 2, 8),
          ...threeSets('Dominadas', 5, 0, 2, 8),
          ...threeSets('Remo con barra', 10, 25 + progress, 2, 8)
        ]
      },
      {
        nombre: `${LUCIA_PREFIX}Full body`,
        templateName: 'Full body inicial',
        timestamp: weekDate(weekOffset, 3),
        grupoMuscularEtiqueta: 'Cuerpo completo',
        sets: [
          ...threeSets('Sentadilla', 10, 40 + progress, 2, 8),
          ...threeSets('Flexiones', 10, 0, 2, 8),
          ...threeSets('Remo con barra', 10, 25 + progress, 2, 8),
          ...threeSets('Plancha', 1, 0, 2, 7)
        ]
      }
    ];
  })
    .flat()
    .filter((workout) => workout.timestamp.getTime() <= now.getTime());
}

async function getPreviousSessions(queryInterface, userId, transaction) {
  const rows = await queryInterface.sequelize.query(
    `
      SELECT sw."id", sw."workoutTemplateId", sw."orden", pw."numeroSemana"
      FROM "scheduled_workouts" sw
      INNER JOIN "program_weeks" pw ON pw."id" = sw."programWeekId"
      INNER JOIN "training_programs" tp ON tp."id" = pw."trainingProgramId"
      WHERE tp."nombre" = :programName AND tp."userId" = :userId
    `,
    { replacements: { programName: PREVIOUS_PROGRAM, userId }, type: QueryTypes.SELECT, transaction }
  );

  return new Map(rows.map((row) => [`${row.numeroSemana}-${row.orden}`, row]));
}

async function removeHistory(queryInterface, transaction) {
  await queryInterface.sequelize.query(
    `
      DELETE FROM "workouts"
      WHERE ("userId" = (SELECT "id" FROM "users" WHERE "email" = :demo)
             AND ("nombre" LIKE :previous OR "nombre" LIKE :free))
         OR ("userId" = (SELECT "id" FROM "users" WHERE "email" = :lucia)
             AND "nombre" LIKE :lucia_prefix)
    `,
    {
      replacements: {
        demo: DEMO_EMAIL,
        lucia: LUCIA_EMAIL,
        previous: `${PREVIOUS_PREFIX}%`,
        free: `${FREE_PREFIX}%`,
        lucia_prefix: `${LUCIA_PREFIX}%`
      },
      transaction
    }
  );
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();
    const now = new Date();

    try {
      await removeHistory(queryInterface, transaction);

      const demoId = await getUserId(queryInterface, DEMO_EMAIL, transaction);
      const demo = {
        userId: demoId,
        exerciseIds: await getVisibleIds(queryInterface, 'exercises', demoId, transaction)
      };
      const demoTemplates = await getVisibleIds(queryInterface, 'workout_templates', demoId, transaction);
      const sessions = await getPreviousSessions(queryInterface, demoId, transaction);

      for (const workout of previousProgramWorkouts()) {
        const session = sessions.get(`${workout.week}-${workout.order}`);

        if (!session) {
          throw new Error(`Falta la sesión ${workout.week}-${workout.order} de "${PREVIOUS_PROGRAM}"`);
        }

        await insertWorkout(
          queryInterface,
          { ...workout, workoutTemplateId: session.workoutTemplateId, scheduledWorkoutId: session.id },
          demo,
          transaction
        );
      }

      for (const workout of freeWorkouts()) {
        await insertWorkout(
          queryInterface,
          {
            ...workout,
            workoutTemplateId: workout.templateName
              ? requireId(demoTemplates, workout.templateName, 'la rutina')
              : null
          },
          demo,
          transaction
        );
      }

      const luciaId = await getUserId(queryInterface, LUCIA_EMAIL, transaction);
      const lucia = {
        userId: luciaId,
        exerciseIds: await getVisibleIds(queryInterface, 'exercises', luciaId, transaction)
      };
      const luciaTemplates = await getVisibleIds(queryInterface, 'workout_templates', luciaId, transaction);

      for (const workout of luciaWorkouts(now)) {
        await insertWorkout(
          queryInterface,
          { ...workout, workoutTemplateId: requireId(luciaTemplates, workout.templateName, 'la rutina') },
          lucia,
          transaction
        );
      }

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  async down(queryInterface) {
    await removeHistory(queryInterface);
  }
};
