import { describe, expect, it } from 'vitest';
import { TrainingProgram } from '../../src/models';
import { api, bearer, createUser } from '../helpers/fixtures';

/**
 * Todos los listados se pueden paginar (?page=&limit=) y ordenar (?sort=&order=), y
 * combinan eso con la búsqueda. Sin page ni limit devuelven el listado completo.
 */
const names = (items: { nombre: string }[]) => items.map((item) => item.nombre);

describe('paginación y orden de planes', () => {
  async function setup() {
    const ana = await createUser();
    await TrainingProgram.bulkCreate([
      { nombre: 'C', estado: 'pausado', userId: ana.user.id },
      { nombre: 'A', estado: 'activo', userId: ana.user.id },
      { nombre: 'B', estado: 'finalizado', userId: ana.user.id }
    ]);
    return ana;
  }

  it('ordena por estado', async () => {
    const ana = await setup();

    const response = await api()
      .get('/api/training-programs')
      .query({ sort: 'estado', order: 'asc', page: 1, limit: 10 })
      .set(bearer(ana.token))
      .expect(200);
    expect(response.body.trainingPrograms.map((program: { estado: string }) => program.estado)).toEqual([
      'activo',
      'finalizado',
      'pausado'
    ]);
  });

  it('pagina con el total y respeta el orden por nombre', async () => {
    const ana = await setup();

    const response = await api()
      .get('/api/training-programs')
      .query({ sort: 'nombre', order: 'asc', page: 2, limit: 2 })
      .set(bearer(ana.token))
      .expect(200);
    expect(response.body.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(names(response.body.trainingPrograms)).toEqual(['C']);
  });

  it('sin page ni limit devuelve todo, sin paginación', async () => {
    const ana = await setup();

    const response = await api().get('/api/training-programs').set(bearer(ana.token)).expect(200);
    expect(response.body.trainingPrograms).toHaveLength(3);
    expect(response.body.pagination).toBeUndefined();
  });

  it('valida los parámetros de orden, página y estado', async () => {
    const ana = await setup();
    await api().get('/api/training-programs').query({ sort: 'userId' }).set(bearer(ana.token)).expect(400);
    await api().get('/api/training-programs').query({ order: 'arriba' }).set(bearer(ana.token)).expect(400);
    await api().get('/api/training-programs').query({ limit: 500 }).set(bearer(ana.token)).expect(400);
    await api().get('/api/training-programs').query({ estado: 'borrador' }).set(bearer(ana.token)).expect(400);
  });
});
