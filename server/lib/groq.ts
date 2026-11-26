import { query, queryOne } from '../db.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';

const PREFERRED_CHAT_MODELS = [
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
] as const;

const DEPRECATED_MODELS = new Set([
  'llama-3.1-8b-instant',
  'llama-3.3-70b-versatile',
]);

const NON_CHAT_MODEL_RE = /(whisper|orpheus|guard|safeguard|tts|embed|moderation)/i;
const MODELS_CACHE_TTL_MS = 10 * 60 * 1000;

let cachedModels: string[] | null = null;
let cachedModelsAt = 0;

export function hasGroqKey(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function getCleanGroqKey(): string {
  return (process.env.GROQ_API_KEY || '').trim().replace(/^["']|["']$/g, '');
}

function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  const match = trimmed.match(/\{[\s\S]*\}/);
  return match ? match[0] : trimmed;
}

async function fetchAvailableGroqModels(apiKey: string): Promise<string[]> {
  const now = Date.now();
  if (cachedModels && now - cachedModelsAt < MODELS_CACHE_TTL_MS) {
    return cachedModels;
  }

  try {
    const res = await fetch(GROQ_MODELS_URL, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      data?: Array<{ id?: string; active?: boolean }>;
    };
    const models = (Array.isArray(data.data) ? data.data : [])
      .filter((m) => m.id && m.active !== false)
      .map((m) => m.id as string);

    if (models.length > 0) {
      cachedModels = models;
      cachedModelsAt = now;
    }
    return models;
  } catch {
    return [];
  }
}

class GroqHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function callGroqChatOnce<T>(
  model: string,
  apiKey: string,
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number },
): Promise<{ data: T; model: string; tokensUsed: number | null }> {
  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: options.temperature ?? 0.5,
    max_tokens: options.maxTokens ?? 750,
    response_format: { type: 'json_object' },
  };

  if (model.startsWith('openai/gpt-oss-')) {
    body.reasoning_effort = 'low';
  }

  const res = await fetch(GROQ_CHAT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new GroqHttpError(res.status, `Groq API (${res.status}): ${errText.slice(0, 200)}`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { total_tokens?: number };
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Groq API retornou resposta vazia.');
  }

  const parsed = JSON.parse(stripJsonFence(content)) as T;
  return {
    data: parsed,
    model,
    tokensUsed:
      typeof payload.usage?.total_tokens === 'number'
        ? payload.usage.total_tokens
        : null,
  };
}

export async function groqChatJson<T = Record<string, unknown>>(
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
): Promise<{ data: T; model: string; tokensUsed: number | null }> {
  const apiKey = getCleanGroqKey();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY não configurada no servidor.');
  }

  const envModel = process.env.GROQ_CHAT_MODEL?.trim();
  const candidates: string[] = [];
  if (envModel && !DEPRECATED_MODELS.has(envModel)) {
    candidates.push(envModel);
  }
  for (const m of PREFERRED_CHAT_MODELS) {
    if (!candidates.includes(m)) candidates.push(m);
  }

  let lastError: Error | null = null;
  let sawModelNotFound = false;

  for (const model of candidates) {
    try {
      return await callGroqChatOnce<T>(model, apiKey, messages, options);
    } catch (err) {
      if (err instanceof GroqHttpError) {
        if (err.status === 401 || err.status === 403) {
          throw err;
        }
        if (err.status === 404) {
          sawModelNotFound = true;
        }
      }
      lastError = err instanceof Error ? err : new Error('Falha na comunicação com Groq.');
      console.warn(`[EntrevistAI Groq] Modelo ${model} falhou:`, lastError.message);
    }
  }

  if (sawModelNotFound) {
    cachedModels = null;
    const allModels = await fetchAvailableGroqModels(apiKey);
    const discovered = allModels.find(
      (m) => !NON_CHAT_MODEL_RE.test(m) && !candidates.includes(m),
    );
    if (discovered) {
      return await callGroqChatOnce<T>(discovered, apiKey, messages, options);
    }
  }

  throw lastError ?? new Error('Falha ao consultar a Groq API.');
}

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

async function callGroqWhisperOnce(
  audioBlob: Blob,
  filename: string,
  model: string,
  apiKey: string,
): Promise<{ text: string; model: string }> {
  const form = new FormData();
  form.append('file', audioBlob, filename);
  form.append('model', model);
  form.append('language', 'pt');
  form.append('response_format', 'json');

  const res = await fetch(GROQ_STT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new GroqHttpError(res.status, `Groq Whisper (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { text?: string };
  return {
    text: (data.text ?? '').trim(),
    model,
  };
}

export async function groqTranscribeAudio(
  audioBlob: Blob,
  filename = 'resposta.webm',
): Promise<{ text: string; model: string }> {
  const apiKey = getCleanGroqKey();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY não configurada no servidor.');
  }

  if (audioBlob.size <= 0) {
    throw new Error('Áudio vazio. Grave novamente antes de enviar.');
  }
  if (audioBlob.size > MAX_AUDIO_BYTES) {
    throw new Error('Arquivo de áudio excede o limite de 10 MB.');
  }

  const preferredStt = [
    process.env.GROQ_STT_MODEL?.trim() || 'whisper-large-v3-turbo',
    'whisper-large-v3',
  ];
  const candidates = [...new Set(preferredStt)];

  let lastError: Error | null = null;
  let sawModelNotFound = false;

  for (const model of candidates) {
    try {
      return await callGroqWhisperOnce(audioBlob, filename, model, apiKey);
    } catch (err) {
      if (err instanceof GroqHttpError) {
        if (err.status === 401 || err.status === 403) throw err;
        if (err.status === 404) sawModelNotFound = true;
      }
      lastError = err instanceof Error ? err : new Error('Erro no Groq Whisper.');
    }
  }

  if (sawModelNotFound) {
    cachedModels = null;
    const allModels = await fetchAvailableGroqModels(apiKey);
    const whisperModel = allModels.find(
      (m) => /whisper/i.test(m) && !candidates.includes(m),
    );
    if (whisperModel) {
      return await callGroqWhisperOnce(audioBlob, filename, whisperModel, apiKey);
    }
  }

  throw lastError ?? new Error('Falha na transcrição de áudio com Groq.');
}

export async function checkAiDailyLimit(userId: string): Promise<{
  allowed: boolean;
  used: number;
  limit: number;
}> {
  const limit = Math.max(1, Number(process.env.AI_DAILY_LIMIT || 30));
  if (!process.env.DATABASE_URL) {
    return { allowed: true, used: 0, limit };
  }

  try {
    const row = await queryOne<{ total: string }>(
      `select count(*)::text as total
       from public.ai_log
       where user_id = $1
         and action in ('chat', 'hint', 'evaluate')
         and (created_at at time zone 'America/Sao_Paulo')::date =
             (now() at time zone 'America/Sao_Paulo')::date`,
      [userId],
    );
    const used = Number(row?.total ?? 0);
    return { allowed: used < limit, used, limit };
  } catch {
    return { allowed: true, used: 0, limit };
  }
}

export async function logAiUsage(params: {
  userId: string;
  interviewId?: string | null;
  action: 'stt' | 'chat' | 'hint' | 'evaluate' | 'tts';
  model?: string | null;
  tokensUsed?: number | null;
}) {
  if (!process.env.DATABASE_URL) return;
  try {
    await query(
      `insert into public.ai_log (user_id, interview_id, action, model, tokens_used)
       values ($1, $2, $3, $4, $5)`,
      [
        params.userId,
        params.interviewId ?? null,
        params.action,
        params.model ?? null,
        params.tokensUsed ?? null,
      ],
    );
  } catch {
    // never break user flow for audit log errors
  }
}
