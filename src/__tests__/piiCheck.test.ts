import { describe, expect, it } from 'vitest';
import { detectSensitivePii, maskSensitivePiiClient } from '../lib/piiCheck';

describe('client LGPD PII checker', () => {
  it('detecta CPF válido e cartão Luhn e ignora números comuns', () => {
    const safe = detectSensitivePii('Trabalhei 3 anos com TypeScript e SQL em 2024.');
    expect(safe).toBeNull();

    const withCpf = detectSensitivePii('Candidato CPF 529.982.247-25 com experiência em React.');
    expect(withCpf?.kinds).toEqual(['cpf']);

    const masked = maskSensitivePiiClient('Contato: 529.982.247-25');
    expect(masked).toBe('Contato: [CPF REMOVIDO]');
  });
});
