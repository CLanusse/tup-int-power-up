import { sequelize } from '../../src/models';

const TABLES = [
  'user_tokens',
  'workout_sets',
  'workouts',
  'scheduled_workouts',
  'program_weeks',
  'training_programs',
  'workout_template_exercises',
  'workout_templates',
  'exercise_muscle_groups',
  'exercises',
  'muscle_groups',
  'users'
];

export async function resetDatabase(): Promise<void> {
  const databaseName = sequelize.getDatabaseName();

  // Resguardo: nunca vaciar una base que no sea de tests.
  if (!databaseName.endsWith('_test')) {
    throw new Error(`Los tests de integración solo pueden ejecutarse sobre una base *_test (actual: ${databaseName})`);
  }

  await sequelize.query(`TRUNCATE TABLE ${TABLES.map((table) => `"${table}"`).join(', ')} RESTART IDENTITY CASCADE`);
}
