import { describe, expect, it } from 'vitest';
import { TrainingProgram } from '../../src/models';
import { api, bearer, createUser } from '../helpers/fixtures';

/**
 * Búsquedas de los listados: se resuelven en la base (?q= y filtros), sin distinguir
 * mayúsculas ni acentos, y nunca devuelven recursos privados de otro usuario.
 */
const names = (items: { nombre: string }[]) => items.map((item) => item.nombre);

describe('búsqueda de planes', () => {
  it('busca planes por nombre y filtra por estado', async () => {
    const ana = await createUser();
    await TrainingProgram.create({ nombre: 'Fuerza base', userId: ana.user.id, estado: 'finalizado' });
    await TrainingProgram.create({ nombre: 'Definición', userId: ana.user.id, estado: 'pausado' });
    await TrainingProgram.create({ nombre: 'Fuerza máxima', userId: null, estado: 'activo' });

    const fuerza = await api().get('/api/training-programs').query({ q: 'fuerza' }).set(bearer(ana.token)).expect(200);
    expect(names(fuerza.body.trainingPrograms).sort()).toEqual(['Fuerza base', 'Fuerza máxima']);

    const definicion = await api().get('/api/training-programs').query({ q: 'definicion' }).set(bearer(ana.token));
    expect(names(definicion.body.trainingPrograms)).toEqual(['Definición']);

    const finalizados = await api()
      .get('/api/training-programs')
      .query({ estado: 'finalizado' })
      .set(bearer(ana.token))
      .expect(200);
    expect(names(finalizados.body.trainingPrograms)).toEqual(['Fuerza base']);
  });
});
