import { describe, expect, it } from 'vitest';
import {
  getFallbackPersonaSystemPrompt,
  normalizeInterviewerReply,
  normalizeQuickHintReply,
  renderPersonaPrompt,
  stripSpeechArtifacts,
  suggestStageForTurn,
} from '../../server/prompts/builders.js';

describe('prompt builders', () => {
  it('sugere etapas coerentes com a persona e turno', () => {
    expect(suggestStageForTurn(1, 8, 'calmo')).toBe('abertura');
    expect(suggestStageForTurn(2, 8, 'curioso')).toBe('trajetoria');
    expect(suggestStageForTurn(7, 8, 'calmo')).toBe('fit_valores');
    expect(suggestStageForTurn(7, 8, 'provocador')).toBe('pegadinha');
    expect(suggestStageForTurn(8, 8, 'desafiador')).toBe('encerramento');
  });

  it('substitui placeholders do template da persona sem vazar marcadores', () => {
    const template = getFallbackPersonaSystemPrompt('curioso');
    const rendered = renderPersonaPrompt(template, {
      candidatoNome: 'Ana Souza',
      empresaVaga: 'Empresa Tech — Dev Júnior',
      nivel: 'junior',
      descricaoVaga: 'React, TypeScript e SQL.',
      curriculoUsado: 'Projeto StudyFlow com PostgreSQL e autenticação.',
      turnoAtual: 3,
      totalTurnosAlvo: 8,
      etapaSugerida: 'star',
    });

    expect(rendered).toContain('Ana Souza');
    expect(rendered).toContain('Empresa Tech — Dev Júnior');
    expect(rendered).toContain('Turno 3 de 8');
    expect(rendered).not.toContain('{{CANDIDATO_NOME}}');
    expect(rendered).not.toContain('{{DESCRICAO_VAGA}}');
  });

  it('remove rubricas cênicas e markdown para fala limpa no TTS', () => {
    const clean = stripSpeechArtifacts('*(sorri levemente)* **Muito bem**, me explica *pausa* como fez `isso`.');
    expect(clean).toBe('Muito bem, me explica como fez isso.');
  });

  it('normaliza resposta do entrevistador com limites seguros', () => {
    const reply = normalizeInterviewerReply(
      {
        fala: '*sorri* Qual foi o SEU papel nesse projeto?',
        expressao: 'invalida',
        pausa_antes_seg: 25,
        etapa: 'star',
        eh_followup: true,
        eh_pegadinha: false,
        encerrar_entrevista: false,
        dica_interna: 'Isole sua contribuição individual.',
      },
      'trajetoria',
    );

    expect(reply.fala).toBe('Qual foi o SEU papel nesse projeto?');
    expect(reply.expressao).toBe('neutro');
    expect(reply.pausa_antes_seg).toBe(10);
    expect(reply.etapa).toBe('star');
    expect(reply.eh_followup).toBe(true);
  });

  it('normaliza dica rápida mesmo quando payload vem parcial', () => {
    const hint = normalizeQuickHintReply({
      alerta_pegadinha: true,
      estrutura_sugerida: ['Passo A', 'Passo B', 'Passo C', 'Passo D'],
    });

    expect(hint.alerta_pegadinha).toBe(true);
    expect(hint.estrutura_sugerida).toEqual(['Passo A', 'Passo B', 'Passo C']);
    expect(hint.intencao_recrutador.length).toBeGreaterThan(10);
  });
});
