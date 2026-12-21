import { describe, expect, it } from 'vitest';
import {
  average,
  calculateSetVolume,
  calculateTotalVolume,
  estimateOneRepMax,
  intensityLevel,
  isValidTimeZone,
  percentage,
  presentValues,
  round,
  toDateKey
} from '../../src/utils/metrics';

describe('volumen de entrenamiento', () => {
  it('calcula el volumen de una serie como repeticiones por peso', () => {
    expect(calculateSetVolume({ repeticiones: 10, peso: 60 })).toBe(600);
  });

  it('suma el volumen de varias series', () => {
    const sets = [
      { repeticiones: 10, peso: 60 },
      { repeticiones: 8, peso: 62.5 },
      { repeticiones: 12, peso: 0 }
    ];

    expect(calculateTotalVolume(sets)).toBe(1100);
  });

  it('devuelve 0 si no hay series', () => {
    expect(calculateTotalVolume([])).toBe(0);
  });
});

describe('1RM estimado (Epley)', () => {
  it('aplica peso * (1 + repeticiones / 30)', () => {
    expect(estimateOneRepMax({ peso: 100, repeticiones: 10 })).toBeCloseTo(133.33, 2);
  });

  it('con una sola repetición el 1RM es el peso levantado', () => {
    expect(estimateOneRepMax({ peso: 140, repeticiones: 1 })).toBe(140);
  });
});

describe('promedios y porcentajes', () => {
  it('promedia y redondea a dos decimales', () => {
    expect(average([7, 8, 8.5])).toBe(7.83);
  });

  it('devuelve null cuando no hay valores', () => {
    expect(average([])).toBeNull();
  });

  it('descarta valores nulos o indefinidos', () => {
    expect(presentValues([8, null, undefined, 0, 9])).toEqual([8, 0, 9]);
  });

  it('calcula porcentajes enteros y evita dividir por cero', () => {
    expect(percentage(2, 3)).toBe(67);
    expect(percentage(0, 0)).toBe(0);
  });

  it('redondea con la cantidad de decimales indicada', () => {
    expect(round(1.23456)).toBe(1.23);
    expect(round(1.23456, 3)).toBe(1.235);
  });
});

describe('agrupación por día con zona horaria', () => {
  // 2026-11-17 01:30 UTC = 2026-11-16 22:30 en Argentina (UTC-3)
  const lateNightInArgentina = new Date('2026-11-17T01:30:00.000Z');

  it('usa UTC por defecto', () => {
    expect(toDateKey(lateNightInArgentina)).toBe('2026-11-17');
  });

  it('asigna la sesión al día local del usuario', () => {
    expect(toDateKey(lateNightInArgentina, 'America/Argentina/Buenos_Aires')).toBe('2026-11-16');
  });

  it('valida zonas horarias IANA', () => {
    expect(isValidTimeZone('America/Argentina/Buenos_Aires')).toBe(true);
    expect(isValidTimeZone('Marte/Olympus')).toBe(false);
  });
});

describe('nivel de intensidad del mapa de actividad', () => {
  it('escala de 1 a 4 según el día de mayor volumen', () => {
    expect(intensityLevel(1000, 1000, 1)).toBe(4);
    expect(intensityLevel(500, 1000, 1)).toBe(2);
    expect(intensityLevel(1, 1000, 1)).toBe(1);
  });

  it('sin volumen usa la cantidad de entrenamientos, con tope 4', () => {
    expect(intensityLevel(0, 0, 2)).toBe(2);
    expect(intensityLevel(0, 0, 9)).toBe(4);
  });
});
