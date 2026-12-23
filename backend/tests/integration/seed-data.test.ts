import path from 'node:path';
import { QueryTypes, Sequelize } from 'sequelize';
import { sequelize } from '../../src/models';
import { api, bearer } from '../helpers/fixtures';
import { generarToken } from '../../src/middlewares/auth.middleware';
import { User } from '../../src/models';
import { describe, expect, it } from 'vitest';

/**
 * Datos de demostración (docs/datos-de-prueba.md): verifica que los seeders cargan lo
 * necesario para probar cada punto de la consigna y que se pueden volver a correr.
 */
const SEEDERS = [
  '20260622010000-seed-muscle-groups.js',
  '20260622020000-seed-exercises.js',
  '20260622030000-seed-workout-templates.js',
  '20260714010000-seed-training-programs.js',
  '20260726000000-seed-demo-user-activity.js',
  '20261116020000-seed-admin-user.js',
  '20261202000000-seed-demo-accounts.js',
  '20261202010000-seed-demo-personal-catalog.js',
  '20261202020000-seed-demo-history.js'
];

interface Seeder {
  up: (queryInterface: unknown, sequelizeClass: typeof Sequelize) => Promise<void>;
}

async function loadSeeder(file: string): Promise<Seeder> {
  const module = await import(path.resolve(__dirname, '../../seeders', file));
  return (module.default ?? module) as Seeder;
}

async function runSeeders(files = SEEDERS) {
  for (const file of files) {
    const seeder = await loadSeeder(file);
    await seeder.up(sequelize.getQueryInterface(), Sequelize);
  }
}

async function count(sql: string, replacements: Record<string, unknown> = {}) {
  const [row] = await sequelize.query<{ total: string }>(sql, { replacements, type: QueryTypes.SELECT });
  return Number(row.total);
}

const demoWorkouts = () =>
  count(
    `SELECT COUNT(*) AS total FROM "workouts" w JOIN "users" u ON u."id" = w."userId" WHERE u."email" = 'demo@powerup.com'`
  );

async function demoToken() {
  const demo = await User.findOne({ where: { email: 'demo@powerup.com' } });
  return generarToken(demo!);
}

describe('datos de demostración', () => {
  it('carga las 12 cuentas, con dos admin y dos sin verificar', async () => {
    await runSeeders();

    expect(await count('SELECT COUNT(*) AS total FROM "users"')).toBe(12);
    expect(await count(`SELECT COUNT(*) AS total FROM "users" WHERE "rol" = 'admin'`)).toBe(2);
    expect(await count('SELECT COUNT(*) AS total FROM "users" WHERE "emailVerificadoAt" IS NULL')).toBe(2);
  });

  it('la demo tiene historial para paginar y planes en tres estados', async () => {
    await runSeeders();

    // Entre 33 y 35 según el día de la semana: más de 3 páginas de 10.
    expect(await demoWorkouts()).toBeGreaterThan(30);

    const rows = await sequelize.query<{ estado: string }>(
      `SELECT tp."estado" FROM "training_programs" tp
       WHERE tp."userId" IS NULL
          OR tp."userId" = (SELECT "id" FROM "users" WHERE "email" = 'demo@powerup.com')`,
      { type: QueryTypes.SELECT }
    );
    expect(rows.map((row) => row.estado).sort()).toEqual(['activo', 'finalizado', 'pausado']);
  });

  it('la demo no ve los recursos privados de Lucía', async () => {
    await runSeeders();
    const token = await demoToken();

    const exercises = await api().get('/api/exercises').set(bearer(token));
    const names = exercises.body.exercises.map((exercise: { nombre: string }) => exercise.nombre);
    expect(names).toContain('Sentadilla búlgara');
    expect(names).toContain('Remo con barra');
    expect(names).not.toContain('Remo en polea baja');

    const routines = await api().get('/api/workout-templates').set(bearer(token));
    const routineNames = routines.body.workoutTemplates.map((routine: { nombre: string }) => routine.nombre);
    expect(routineNames).toContain('Brazos express');
    expect(routineNames).not.toContain('Espalda de Lucía');
  });

  it('volver a correr los seeders no duplica datos', async () => {
    await runSeeders();
    const workouts = await demoWorkouts();
    const exercises = await count('SELECT COUNT(*) AS total FROM "exercises"');

    await runSeeders(SEEDERS.slice(-3));

    expect(await count('SELECT COUNT(*) AS total FROM "users"')).toBe(12);
    expect(await demoWorkouts()).toBe(workouts);
    expect(await count('SELECT COUNT(*) AS total FROM "exercises"')).toBe(exercises);
  });
});
