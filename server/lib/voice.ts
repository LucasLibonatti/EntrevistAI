import { EdgeTTS } from '@travisvn/edge-tts';
import type { PersonaId } from '../prompts/catalog.js';
import { stripSpeechArtifacts } from '../prompts/builders.js';
import { groqTranscribeAudio, hasGroqKey } from './groq.js';

export type TtsProviderName = 'edge' | 'elevenlabs';
export type SttProviderName = 'huggingface' | 'deepgram' | 'groq';

export interface EdgeVoiceConfig {
  voice: string;
  rate: string;
  pitch: string;
}

export const EDGE_VOICE_BY_PERSONA: Record<PersonaId, EdgeVoiceConfig> = {
  calmo: { voice: 'pt-BR-FranciscaNeural', rate: '-4%', pitch: '+0Hz' },
  curioso: { voice: 'pt-BR-AntonioNeural', rate: '+4%', pitch: '+2Hz' },
  desafiador: { voice: 'pt-BR-FabioNeural', rate: '+0%', pitch: '-3Hz' },
  provocador: { voice: 'pt-BR-HumbertoNeural', rate: '-2%', pitch: '-4Hz' },
};

export interface SynthesizeSpeechResult {
  audio: Uint8Array;
  contentType: string;
  provider: TtsProviderName;
  voice: string;
}

export interface TranscribeResult {
  text: string;
  provider: SttProviderName;
  model: string;
}

export function hasElevenLabsKey(): boolean {
  return Boolean(process.env.ELEVENLABS_API_KEY?.trim());
}

export function hasHuggingFaceKey(): boolean {
  return Boolean(process.env.HUGGINGFACE_API_KEY?.trim());
}

export function hasDeepgramKey(): boolean {
  return Boolean(process.env.DEEPGRAM_API_KEY?.trim());
}

export function getVoiceCapabilities() {
  const ttsMode = (process.env.TTS_PROVIDER?.trim().toLowerCase() || 'edge') as
    | 'edge'
    | 'elevenlabs'
    | 'auto';
  const ttsProviders: string[] = ['edge'];
  if (hasElevenLabsKey()) ttsProviders.push('elevenlabs');
  ttsProviders.push('browser');

  const sttProviders: string[] = ['browser'];
  if (hasHuggingFaceKey()) sttProviders.push('huggingface');
  if (hasDeepgramKey()) sttProviders.push('deepgram');
  if (hasGroqKey()) sttProviders.push('groq');

  return {
    ttsDefault: ttsMode === 'elevenlabs' && hasElevenLabsKey() ? 'elevenlabs' : 'edge',
    ttsProviders,
    sttProviders,
  };
}

export async function synthesizeWithEdge(
  text: string,
  personaId: PersonaId,
): Promise<SynthesizeSpeechResult> {
  const cleanText = stripSpeechArtifacts(text).slice(0, 1500);
  if (!cleanText) {
    throw new Error('Texto vazio para síntese de voz.');
  }

  const cfg = EDGE_VOICE_BY_PERSONA[personaId] ?? EDGE_VOICE_BY_PERSONA.calmo;
  const tts = new EdgeTTS(cleanText, cfg.voice, {
    rate: cfg.rate,
    pitch: cfg.pitch,
    volume: '+0%',
  });

  const result = await tts.synthesize();
  const buffer = await result.audio.arrayBuffer();
  const audio = new Uint8Array(buffer);
  if (audio.byteLength === 0) {
    throw new Error('Edge TTS retornou áudio vazio.');
  }

  return {
    audio,
    contentType: 'audio/mpeg',
    provider: 'edge',
    voice: cfg.voice,
  };
}

export async function synthesizeWithElevenLabs(text: string): Promise<SynthesizeSpeechResult> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY não configurada no servidor.');
  }

  const cleanText = stripSpeechArtifacts(text).slice(0, 1500);
  if (!cleanText) {
    throw new Error('Texto vazio para síntese de voz.');
  }

  const voiceId =
    process.env.ELEVENLABS_VOICE_ID?.trim() ||
    process.env.JARVIS_VOZ?.trim() ||
    'pNInz6obpgDQGcFmaJgB';
  const modelId =
    process.env.ELEVENLABS_MODEL?.trim() ||
    process.env.JARVIS_MODELO_VOZ?.trim() ||
    'eleven_multilingual_v2';

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: cleanText,
        model_id: modelId,
        voice_settings: {
          stability: 0.55,
          similarity_boost: 0.75,
        },
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`ElevenLabs (${res.status}): ${errText.slice(0, 180)}`);
  }

  const buffer = await res.arrayBuffer();
  const audio = new Uint8Array(buffer);
  if (audio.byteLength === 0) {
    throw new Error('ElevenLabs retornou áudio vazio.');
  }

  return {
    audio,
    contentType: 'audio/mpeg',
    provider: 'elevenlabs',
    voice: voiceId,
  };
}

export async function synthesizeSpeech(
  text: string,
  personaId: PersonaId,
): Promise<SynthesizeSpeechResult> {
  const providerPref = (process.env.TTS_PROVIDER?.trim().toLowerCase() || 'edge') as
    | 'edge'
    | 'elevenlabs'
    | 'auto';

  if (providerPref === 'elevenlabs' && hasElevenLabsKey()) {
    try {
      return await synthesizeWithElevenLabs(text);
    } catch (err) {
      console.warn('[EntrevistAI TTS] ElevenLabs falhou, usando fallback Edge Neural:', err);
      return await synthesizeWithEdge(text, personaId);
    }
  }

  try {
    return await synthesizeWithEdge(text, personaId);
  } catch (err) {
    if (providerPref === 'auto' && hasElevenLabsKey()) {
      console.warn('[EntrevistAI TTS] Edge falhou, tentando fallback ElevenLabs:', err);
      return await synthesizeWithElevenLabs(text);
    }
    throw err;
  }
}

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

export async function transcribeWithHuggingFace(audioBlob: Blob): Promise<TranscribeResult> {
  const apiKey = process.env.HUGGINGFACE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('HUGGINGFACE_API_KEY não configurada.');
  }
  if (audioBlob.size <= 0 || audioBlob.size > MAX_AUDIO_BYTES) {
    throw new Error('Tamanho de áudio inválido para transcrição.');
  }

  const model =
    process.env.HUGGINGFACE_STT_MODEL?.trim() || 'openai/whisper-large-v3-turbo';
  const audioBuffer = await audioBlob.arrayBuffer();

  const res = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': audioBlob.type || 'audio/webm',
    },
    body: audioBuffer,
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Hugging Face STT (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as { text?: string };
  return {
    text: (data.text ?? '').trim(),
    provider: 'huggingface',
    model,
  };
}

export async function transcribeWithDeepgram(audioBlob: Blob): Promise<TranscribeResult> {
  const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('DEEPGRAM_API_KEY não configurada.');
  }
  if (audioBlob.size <= 0 || audioBlob.size > MAX_AUDIO_BYTES) {
    throw new Error('Tamanho de áudio inválido para transcrição.');
  }

  const audioBuffer = await audioBlob.arrayBuffer();
  const res = await fetch(
    'https://api.deepgram.com/v1/listen?model=nova-2&language=pt-BR&smart_format=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Token ${apiKey}`,
        'Content-Type': audioBlob.type || 'audio/webm',
      },
      body: audioBuffer,
      signal: AbortSignal.timeout(25_000),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Deepgram (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string }> }> };
  };
  const transcript = data.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? '';
  return {
    text: transcript.trim(),
    provider: 'deepgram',
    model: 'nova-2',
  };
}

export async function transcribeAudioMultiProvider(
  audioBlob: Blob,
  filename = 'resposta.webm',
): Promise<TranscribeResult> {
  if (audioBlob.size <= 0) {
    throw new Error('Áudio vazio. Grave novamente antes de enviar.');
  }
  if (audioBlob.size > MAX_AUDIO_BYTES) {
    throw new Error('Arquivo de áudio excede o limite de 10 MB.');
  }

  const pref = (process.env.STT_PROVIDER?.trim().toLowerCase() || 'auto') as
    | 'auto'
    | SttProviderName;

  const available: SttProviderName[] = [];
  if (hasHuggingFaceKey()) available.push('huggingface');
  if (hasDeepgramKey()) available.push('deepgram');
  if (hasGroqKey()) available.push('groq');

  if (available.length === 0) {
    throw new Error(
      'Nenhum provedor STT na nuvem configurado (HUGGINGFACE_API_KEY, DEEPGRAM_API_KEY ou GROQ_API_KEY). Use o modo Voz ao Vivo no navegador.',
    );
  }

  const order: SttProviderName[] =
    pref !== 'auto' && available.includes(pref)
      ? [pref, ...available.filter((p) => p !== pref)]
      : available;

  let lastError: Error | null = null;

  for (const provider of order) {
    try {
      if (provider === 'huggingface') {
        return await transcribeWithHuggingFace(audioBlob);
      }
      if (provider === 'deepgram') {
        return await transcribeWithDeepgram(audioBlob);
      }
      const groqRes = await groqTranscribeAudio(audioBlob, filename);
      return {
        text: groqRes.text,
        provider: 'groq',
        model: groqRes.model,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(`Falha em ${provider}`);
      console.warn(`[EntrevistAI STT] Provedor ${provider} falhou:`, lastError.message);
    }
  }

  throw lastError ?? new Error('Falha ao transcrever o áudio.');
}
