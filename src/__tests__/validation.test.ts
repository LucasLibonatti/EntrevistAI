import { describe, expect, it } from 'vitest';
import {
  buildOpeningTurn,
  isValidPersonaId,
  isValidSeniorityLevel,
  isValidUuid,
  validateCreateInterviewInput,
  validateProfileUpdate,
} from '../../server/lib/validation.js';

describe('validation helpers', () => {
  it('valida UUIDs v1-v5 corretamente', () => {
    expect(isValidUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isValidUuid('nao-eh-uuid')).toBe(false);
    expect(isValidUuid('')).toBe(false);
  });

  it('valida personas e níveis de senioridade', () => {
    expect(isValidPersonaId('calmo')).toBe(true);
    expect(isValidPersonaId('provocador')).toBe(true);
    expect(isValidPersonaId('agressivo')).toBe(false);

    expect(isValidSeniorityLevel('estagio')).toBe(true);
    expect(isValidSeniorityLevel('lideranca')).toBe(true);
    expect(isValidSeniorityLevel('trainee')).toBe(false);
  });

  it('valida atualização de perfil e limites de texto', () => {
    const ok = validateProfileUpdate({
      nome: '  Ana Souza  ',
      cargo_alvo: 'Desenvolvedor Júnior',
      curriculo_padrao: 'Experiência em React, TypeScript e PostgreSQL.',
    });
    expect(ok).toEqual({
      ok: true,
      data: {
        nome: 'Ana Souza',
        cargo_alvo: 'Desenvolvedor Júnior',
        curriculo_padrao: 'Experiência em React, TypeScript e PostgreSQL.',
      },
    });

    const tooLong = validateProfileUpdate({
      curriculo_padrao: 'a'.repeat(30_001),
    });
    expect(tooLong.ok).toBe(false);
  });

  it('valida criação de entrevista e rejeita campos curtos demais', () => {
    const valid = validateCreateInterviewInput({
      interviewer_id: 'curioso',
      empresa_vaga: 'Empresa Tech — Estágio Dev',
      nivel: 'estagio',
      descricao_vaga: 'Vaga de estágio em desenvolvimento web com React, TypeScript e SQL.',
      curriculo_usado: 'Ana Souza, desenvolvedora em formação com projetos em React, TypeScript e PostgreSQL.',
      salvar_curriculo_padrao: true,
    });
    expect(valid.ok).toBe(true);

    const invalid = validateCreateInterviewInput({
      interviewer_id: 'curioso',
      empresa_vaga: 'Empresa Tech',
      nivel: 'estagio',
      descricao_vaga: 'Curta',
      curriculo_usado: 'Curto',
    });
    expect(invalid.ok).toBe(false);
  });
});

describe('buildOpeningTurn', () => {
  it('gera abertura personalizada em português para as 4 personas', () => {
    const personas = ['calmo', 'curioso', 'desafiador', 'provocador'] as const;
    for (const persona of personas) {
      const turn = buildOpeningTurn(persona, 'Carlos Silva', 'Dev Júnior na Acme Tech');
      expect(turn.etapa).toBe('abertura');
      expect(turn.pergunta_ia).toContain('Carlos');
      expect(turn.pergunta_ia).toContain('Dev Júnior na Acme Tech');
      expect(turn.dica_interna.length).toBeGreaterThan(15);
    }
  });
});
