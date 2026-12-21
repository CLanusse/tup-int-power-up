import { afterAll, beforeEach } from 'vitest';
import { sequelize } from '../../src/models';
import { resetDatabase } from '../helpers/db';

// Cada test arranca con la base vacía.
beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await sequelize.close();
});
