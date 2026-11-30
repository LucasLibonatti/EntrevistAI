import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import type { PersonaId } from '../prompts/catalog.js';
import { stripSpeechArtifacts } from '../prompts/builders.js';
import { groqTranscribeAudio, hasGroqKey } from './groq.js';

export type TtsProviderName = 'edge';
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
  provocador: { voice: 'pt-BR-ThalitaMultilingualNeural', rate: '-2%', pitch: '-4Hz' },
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

export function hasHuggingFaceKey(): boolean {
  return Boolean(process.env.HUGGINGFACE_API_KEY?.trim());
}

export function hasDeepgramKey(): boolean {
  return Boolean(process.env.DEEPGRAM_API_KEY?.trim());
}

export function getVoiceCapabilities() {
  const ttsProviders: string[] = ['edge', 'browser'];

  const sttProviders: string[] = ['browser'];
  if (hasHuggingFaceKey()) sttProviders.push('huggingface');
  if (hasDeepgramKey()) sttProviders.push('deepgram');
  if (hasGroqKey()) sttProviders.push('groq');

  return {
    ttsDefault: 'edge',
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
  const tts = new MsEdgeTTS();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    const synthesizeTask = (async () => {
      await tts.setMetadata(cfg.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(cleanText, {
        rate: cfg.rate,
        pitch: cfg.pitch,
      });

      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
      }
      const audio = new Uint8Array(Buffer.concat(chunks));
      if (audio.byteLength === 0) {
        throw new Error('Edge TTS retornou áudio vazio.');
      }
      return audio;
    })();

    const timeoutTask = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error('Edge TTS excedeu o tempo limite de 12s.'));
      }, 12_000);
    });

    const audio = await Promise.race([synthesizeTask, timeoutTask]);

    return {
      audio,
      contentType: 'audio/mpeg',
      provider: 'edge',
      voice: cfg.voice,
    };
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
    tts.close();
  }
}

export async function synthesizeSpeech(
  text: string,
  personaId: PersonaId,
): Promise<SynthesizeSpeechResult> {
  return synthesizeWithEdge(text, personaId);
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
