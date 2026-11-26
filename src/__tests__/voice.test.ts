import { afterEach, describe, expect, it } from 'vitest';
import {
  EDGE_VOICE_BY_PERSONA,
  getVoiceCapabilities,
} from '../../server/lib/voice.js';

describe('voice multi-provider configuration', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('define 4 vozes neurais brasileiras distintas para as 4 personas no Edge TTS', () => {
    const personas = ['calmo', 'curioso', 'desafiador', 'provocador'] as const;
    const voices = personas.map((p) => EDGE_VOICE_BY_PERSONA[p].voice);

    expect(new Set(voices).size).toBe(4);
    for (const voice of voices) {
      expect(voice).toMatch(/^pt-BR-.*Neural$/);
    }
  });

  it('reporta capacidades gratuitas por padrão e ativa opcionais via env', () => {
    delete process.env.ELEVENLABS_API_KEY;
    delete process.env.HUGGINGFACE_API_KEY;
    delete process.env.DEEPGRAM_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.TTS_PROVIDER;

    const base = getVoiceCapabilities();
    expect(base.ttsDefault).toBe('edge');
    expect(base.ttsProviders).toEqual(['edge', 'browser']);
    expect(base.sttProviders).toEqual(['browser']);

    process.env.ELEVENLABS_API_KEY = 'sk_test';
    process.env.TTS_PROVIDER = 'elevenlabs';
    process.env.HUGGINGFACE_API_KEY = 'hf_test';
    process.env.GROQ_API_KEY = 'gsk_test';

    const withKeys = getVoiceCapabilities();
    expect(withKeys.ttsDefault).toBe('elevenlabs');
    expect(withKeys.ttsProviders).toEqual(['edge', 'elevenlabs', 'browser']);
    expect(withKeys.sttProviders).toEqual(['browser', 'huggingface', 'groq']);
  });
});
