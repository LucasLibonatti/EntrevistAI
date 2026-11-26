import { describe, expect, it } from 'vitest';
import {
  PERSONAS_CATALOG,
  calculatePrecisionScore,
  countMoveMetrics,
} from '../../server/prompts/catalog.js';

describe('PERSONAS_CATALOG', () => {
  it('contém as 4 personas válidas ordenadas por nível de pressão', () => {
    expect(PERSONAS_CATALOG).toHaveLength(4);
    expect(PERSONAS_CATALOG.map((p) => p.id)).toEqual([
      'calmo',
      'curioso',
      'desafiador',
      'provocador',
    ]);
    expect(PERSONAS_CATALOG.map((p) => p.nivel_pressao)).toEqual([1, 2, 3, 4]);
  });
});

describe('calculatePrecisionScore', () => {
  it('retorna 0 quando não há turnos avaliados', () => {
    expect(calculatePrecisionScore([])).toBe(0);
  });

  it('calcula a média ponderada respeitando os pesos por etapa', () => {
    const score = calculatePrecisionScore([
      { etapa: 'abertura', nota_lance: 70 }, // peso 0.7 -> 49
      { etapa: 'trajetoria', nota_lance: 80 }, // peso 1.0 -> 80
      { etapa: 'star', nota_lance: 90 }, // peso 1.2 -> 108
      { etapa: 'pegadinha', nota_lance: 95 }, // peso 1.2 -> 114
    ]);
    // (49 + 80 + 108 + 114) / (0.7 + 1.0 + 1.2 + 1.2) = 351 / 4.1 = 85.6097... -> 85.61
    expect(score).toBe(85.61);
  });

  it('limita notas fora da faixa entre 0 e 100', () => {
    expect(
      calculatePrecisionScore([
        { etapa: 'tecnica', nota_lance: 150 },
        { etapa: 'star', nota_lance: 120 },
      ]),
    ).toBe(100);

    expect(
      calculatePrecisionScore([
        { etapa: 'tecnica', nota_lance: -20 },
        { etapa: 'star', nota_lance: -5 },
      ]),
    ).toBe(0);
  });
});

describe('countMoveMetrics', () => {
  it('contabiliza exatamente os 5 tipos de lance do relatório Chess.com', () => {
    const metrics = countMoveMetrics([
      'brilhante',
      'excelente',
      'excelente',
      'bom',
      'imprecisao',
      'capivarada',
    ]);

    expect(metrics).toEqual({
      brilhante: 1,
      excelente: 2,
      bom: 1,
      imprecisao: 1,
      capivarada: 1,
    });
  });
});
