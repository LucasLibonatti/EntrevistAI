import { describe, expect, it } from 'vitest';
import {
  classificationFromScore,
  normalizeEvaluationResult,
  renderEvaluatorPrompt,
} from '../../server/prompts/evaluator.js';

describe('evaluator (Chess.com post-game analysis)', () => {
  it('renderiza prompt do avaliador com contexto real e regra anti-alucinação', () => {
    const prompt = renderEvaluatorPrompt({
      candidatoNome: 'Ana Souza',
      empresaVaga: 'Empresa Tech — Estágio em TI',
      nivel: 'estagio',
      personaId: 'curioso',
      descricaoVaga: 'React, TypeScript, SQL e Git.',
      curriculoUsado: 'Projeto StudyFlow em React e PostgreSQL.',
    });

    expect(prompt).toContain('Ana Souza');
    expect(prompt).toContain('Empresa Tech — Estágio em TI');
    expect(prompt).toContain('brilhante');
    expect(prompt).toContain('capivarada');
    expect(prompt).toContain('NUNCA invente empresas');
  });

  it('mapeia faixas de nota exatamente para os 5 lances do Chess.com', () => {
    expect(classificationFromScore(97)).toBe('brilhante');
    expect(classificationFromScore(95)).toBe('brilhante');
    expect(classificationFromScore(88)).toBe('excelente');
    expect(classificationFromScore(72)).toBe('bom');
    expect(classificationFromScore(50)).toBe('imprecisao');
    expect(classificationFromScore(20)).toBe('capivarada');
  });

  it('normaliza avaliação e recalcula score_precisao e metricas_lances no servidor', () => {
    const normalized = normalizeEvaluationResult(
      {
        resumo_geral: 'Bom desempenho geral.',
        pontos_fortes: ['Comunicação clara'],
        pontos_melhoria: ['Trazer métricas reais'],
        turnos: [
          {
            ordem: 1,
            nota_lance: 70,
            classificacao_lance: 'bom',
            star_componentes: { s: true, t: true, a: false, r: false },
            feedback_ia: 'Abertura clara.',
            resposta_ideal: 'Fale em 2 minutos.',
          },
          {
            ordem: 2,
            nota_lance: 96,
            classificacao_lance: 'brilhante',
            star_componentes: { s: true, t: true, a: true, r: true },
            feedback_ia: 'Excelente uso de STAR.',
            resposta_ideal: 'Resposta exemplar.',
          },
        ],
      },
      [
        { ordem: 1, etapa: 'abertura' },
        { ordem: 2, etapa: 'star' },
      ],
    );

    // (70 * 0.7 + 96 * 1.2) / (0.7 + 1.2) = (49 + 115.2) / 1.9 = 86.421... -> 86.42
    expect(normalized.score_precisao).toBe(86.42);
    expect(normalized.metricas_lances).toEqual({
      brilhante: 1,
      excelente: 0,
      bom: 1,
      imprecisao: 0,
      capivarada: 0,
    });
  });

  it('lida com JSON parcial ou notas fora de faixa sem lançar erro', () => {
    const normalized = normalizeEvaluationResult(
      {
        turnos: [{ ordem: 1, nota_lance: 180, classificacao_lance: 'invalida' }],
      },
      [{ ordem: 1, etapa: 'tecnica' }],
    );

    expect(normalized.score_precisao).toBe(100);
    expect(normalized.turnos[0].nota_lance).toBe(100);
    expect(normalized.turnos[0].classificacao_lance).toBe('brilhante');
    expect(normalized.pontos_fortes.length).toBeGreaterThan(0);
  });
});
