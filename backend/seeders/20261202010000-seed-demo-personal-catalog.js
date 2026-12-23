'use strict';

/**
 * Recursos personales de la demo y de Lucía (ver docs/datos-de-prueba.md).
 *
 * Demo: un grupo muscular, 4 ejercicios (las tres dificultades), 3 rutinas y dos planes
 * personales en estados distintos ("Fuerza base 6 semanas" finalizado y "Definición
 * 4 semanas" pausado hasta la semana próxima). Junto con el plan global en curso, Planes
 * muestra tres estados.
 *
 * Lucía: un ejercicio y una rutina privados. Sirven para comprobar que la demo no los ve
 * ni los encuentra al buscar.
 */
const {
  getUserId,
  getVisibleIds,
  insertRow,
  requireId,
  weekDate
} = require('./lib/demo-helpers');

const DEMO_EMAIL = 'demo@powerup.com';
const LUCIA_EMAIL = 'lucia.fernandez@example.com';

const personal = {
  [DEMO_EMAIL]: {
    muscleGroups: ['Antebrazos'],
    exercises: [
      {
        nombre: 'Curl martillo',
        descripcion: 'Curl con agarre neutro para bíceps y antebrazos.',
        dificultad: 'principiante',
        muscleGroups: ['Biceps', 'Antebrazos']
      },
      {
        nombre: 'Sentadilla búlgara',
        descripcion: 'Sentadilla a una pierna con el pie trasero apoyado en un banco.',
        dificultad: 'avanzado',
        muscleGroups: ['Piernas', 'Gluteos']
      },
      {
        nombre: 'Elevaciones laterales',
        descripcion: 'Aislamiento del deltoide medio con mancuernas.',
        dificultad: 'principiante',
        muscleGroups: ['Hombros']
      },
      {
        nombre: 'Hip thrust',
        descripcion: 'Empuje de cadera con barra, con la espalda apoyada en un banco.',
        dificultad: 'intermedio',
        muscleGroups: ['Gluteos']
      }
    ],
    routines: [
      {
        nombre: 'Brazos express',
        descripcion: 'Rutina corta de bíceps y tríceps para días con poco tiempo.',
        tipo: 'Hipertrofia',
        grupoMuscularEtiqueta: 'Brazos',
        dificultad: 'principiante',
        tiempoEstimado: 30,
        exercises: [
          { exerciseName: 'Curl de biceps', repeticiones: 12, peso: 12 },
          { exerciseName: 'Curl martillo', repeticiones: 12, peso: 10 },
          { exerciseName: 'Extension de triceps', repeticiones: 12, peso: 15 }
        ]
      },
      {
        nombre: 'Glúteos y core',
        descripcion: 'Tren inferior con foco en glúteos y estabilidad.',
        tipo: 'Hipertrofia',
        grupoMuscularEtiqueta: 'Tren inferior',
        dificultad: 'intermedio',
        tiempoEstimado: 40,
        exercises: [
          { exerciseName: 'Hip thrust', repeticiones: 10, peso: 60 },
          { exerciseName: 'Sentadilla búlgara', repeticiones: 10, peso: 12 },
          { exerciseName: 'Plancha', repeticiones: 1, peso: null }
        ]
      },
      {
        nombre: 'Empuje',
        descripcion: 'Pecho, hombros y tríceps.',
        tipo: 'Fuerza',
        grupoMuscularEtiqueta: 'Tren superior',
        dificultad: 'intermedio',
        tiempoEstimado: 45,
        exercises: [
          { exerciseName: 'Press de banca', repeticiones: 8, peso: 55 },
          { exerciseName: 'Press militar', repeticiones: 10, peso: 30 },
          { exerciseName: 'Elevaciones laterales', repeticiones: 15, peso: 8 }
        ]
      }
    ],
    programs: [
      {
        nombre: 'Fuerza base 6 semanas',
        descripcion: 'Plan anterior de la demo: progresión lineal en los ejercicios básicos.',
        objetivo: 'Ganar fuerza en sentadilla, peso muerto y press',
        estado: 'finalizado',
        fechaInicio: () => weekDate(-9, 0),
        fechaFin: () => weekDate(-4, 6),
        weeks: 6,
        deloadWeek: 6,
        sessions: [
          { nombre: 'Día 1 - Full body', templateName: 'Full body inicial', diaSemana: 1 },
          { nombre: 'Día 2 - Tren superior', templateName: 'Fuerza tren superior', diaSemana: 3 },
          { nombre: 'Día 3 - Piernas', templateName: 'Piernas y gluteos', diaSemana: 5 }
        ]
      },
      {
        nombre: 'Definición 4 semanas',
        descripcion: 'Próximo plan de la demo: arranca el lunes que viene.',
        objetivo: 'Mantener la fuerza y sumar volumen en grupos chicos',
        estado: 'pausado',
        fechaInicio: () => weekDate(1, 0),
        fechaFin: () => weekDate(4, 6),
        weeks: 4,
        deloadWeek: null,
        sessions: [
          { nombre: 'Día 1 - Empuje', templateName: 'Empuje', diaSemana: 1 },
          { nombre: 'Día 2 - Glúteos y core', templateName: 'Glúteos y core', diaSemana: 3 },
          { nombre: 'Día 3 - Brazos', templateName: 'Brazos express', diaSemana: 5 }
        ]
      }
    ]
  },
  [LUCIA_EMAIL]: {
    muscleGroups: [],
    exercises: [
      {
        nombre: 'Remo en polea baja',
        descripcion: 'Tracción horizontal sentada en polea.',
        dificultad: 'principiante',
        muscleGroups: ['Espalda', 'Biceps']
      }
    ],
    routines: [
      {
        nombre: 'Espalda de Lucía',
        descripcion: 'Rutina privada de Lucía.',
        tipo: 'Hipertrofia',
        grupoMuscularEtiqueta: 'Espalda',
        dificultad: 'principiante',
        tiempoEstimado: 40,
        exercises: [
          { exerciseName: 'Remo en polea baja', repeticiones: 12, peso: 35 },
          { exerciseName: 'Dominadas', repeticiones: 6, peso: null },
          { exerciseName: 'Remo con barra', repeticiones: 10, peso: 30 }
        ]
      }
    ],
    programs: []
  }
};

async function seedUser(queryInterface, email, data, transaction) {
  const userId = await getUserId(queryInterface, email, transaction);
  const now = new Date();

  for (const nombre of data.muscleGroups) {
    await insertRow(queryInterface, 'muscle_groups', { nombre, userId, createdAt: now, updatedAt: now }, transaction);
  }

  const muscleGroupIds = await getVisibleIds(queryInterface, 'muscle_groups', userId, transaction);

  for (const exercise of data.exercises) {
    const exerciseId = await insertRow(
      queryInterface,
      'exercises',
      {
        nombre: exercise.nombre,
        descripcion: exercise.descripcion,
        dificultad: exercise.dificultad,
        userId,
        createdAt: now,
        updatedAt: now
      },
      transaction
    );

    await queryInterface.bulkInsert(
      'exercise_muscle_groups',
      exercise.muscleGroups.map((name) => ({
        exerciseId,
        muscleGroupId: requireId(muscleGroupIds, name, 'el grupo muscular')
      })),
      { transaction }
    );
  }

  const exerciseIds = await getVisibleIds(queryInterface, 'exercises', userId, transaction);

  for (const routine of data.routines) {
    const workoutTemplateId = await insertRow(
      queryInterface,
      'workout_templates',
      {
        nombre: routine.nombre,
        descripcion: routine.descripcion,
        tipo: routine.tipo,
        userId,
        grupoMuscularEtiqueta: routine.grupoMuscularEtiqueta,
        dificultad: routine.dificultad,
        tiempoEstimado: routine.tiempoEstimado,
        createdAt: now,
        updatedAt: now
      },
      transaction
    );

    await queryInterface.bulkInsert(
      'workout_template_exercises',
      routine.exercises.map((line, index) => ({
        workoutTemplateId,
        exerciseId: requireId(exerciseIds, line.exerciseName, 'el ejercicio'),
        orden: index + 1,
        repeticiones: line.repeticiones,
        peso: line.peso,
        rirObjetivo: 2,
        rpeObjetivo: 8,
        createdAt: now,
        updatedAt: now
      })),
      { transaction }
    );
  }

  const templateIds = await getVisibleIds(queryInterface, 'workout_templates', userId, transaction);

  for (const program of data.programs) {
    const trainingProgramId = await insertRow(
      queryInterface,
      'training_programs',
      {
        nombre: program.nombre,
        descripcion: program.descripcion,
        objetivo: program.objetivo,
        userId,
        fechaInicio: program.fechaInicio(),
        fechaFin: program.fechaFin(),
        estado: program.estado,
        createdAt: now,
        updatedAt: now
      },
      transaction
    );

    for (let numeroSemana = 1; numeroSemana <= program.weeks; numeroSemana += 1) {
      const esDescarga = numeroSemana === program.deloadWeek;
      const programWeekId = await insertRow(
        queryInterface,
        'program_weeks',
        {
          trainingProgramId,
          numeroSemana,
          nombre: esDescarga ? `Semana ${numeroSemana} - descarga` : `Semana ${numeroSemana}`,
          objetivo: esDescarga ? 'Bajar fatiga' : null,
          esDescarga,
          createdAt: now,
          updatedAt: now
        },
        transaction
      );

      await queryInterface.bulkInsert(
        'scheduled_workouts',
        program.sessions.map((session, index) => ({
          programWeekId,
          workoutTemplateId: requireId(templateIds, session.templateName, 'la rutina'),
          nombre: session.nombre,
          diaSemana: session.diaSemana,
          orden: index + 1,
          createdAt: now,
          updatedAt: now
        })),
        { transaction }
      );
    }
  }
}

async function removeUserResources(queryInterface, email, data, transaction) {
  const replacements = {
    email,
    programs: data.programs.map((program) => program.nombre).concat('__ninguno__'),
    routines: data.routines.map((routine) => routine.nombre).concat('__ninguno__'),
    exercises: data.exercises.map((exercise) => exercise.nombre).concat('__ninguno__'),
    muscleGroups: data.muscleGroups.concat('__ninguno__')
  };
  const owner = '"userId" = (SELECT "id" FROM "users" WHERE "email" = :email)';

  // Los entrenamientos que usan estos ejercicios o rutinas impedirían borrarlos: se borran
  // primero. Después de volver a correr este seeder hay que correr el de historial.
  await queryInterface.sequelize.query(
    `
      DELETE FROM "workouts"
      WHERE ${owner}
        AND (
          "workoutTemplateId" IN (SELECT "id" FROM "workout_templates" WHERE ${owner} AND "nombre" IN (:routines))
          OR "id" IN (
            SELECT ws."workoutId"
            FROM "workout_sets" ws
            INNER JOIN "exercises" e ON e."id" = ws."exerciseId"
            WHERE e.${owner} AND e."nombre" IN (:exercises)
          )
        )
    `,
    { replacements, transaction }
  );

  // Orden inverso a la creación. Borrar un plan borra en cascada sus semanas y sesiones.
  await queryInterface.sequelize.query(
    `DELETE FROM "training_programs" WHERE ${owner} AND "nombre" IN (:programs)`,
    { replacements, transaction }
  );
  await queryInterface.sequelize.query(
    `DELETE FROM "workout_templates" WHERE ${owner} AND "nombre" IN (:routines)`,
    { replacements, transaction }
  );
  await queryInterface.sequelize.query(
    `DELETE FROM "exercises" WHERE ${owner} AND "nombre" IN (:exercises)`,
    { replacements, transaction }
  );
  await queryInterface.sequelize.query(
    `DELETE FROM "muscle_groups" WHERE ${owner} AND "nombre" IN (:muscleGroups)`,
    { replacements, transaction }
  );
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      for (const [email, data] of Object.entries(personal)) {
        // Re-ejecutable: primero se borra lo que haya quedado de una corrida anterior.
        await removeUserResources(queryInterface, email, data, transaction);
        await seedUser(queryInterface, email, data, transaction);
      }

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  async down(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      for (const [email, data] of Object.entries(personal)) {
        await removeUserResources(queryInterface, email, data, transaction);
      }

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
};
