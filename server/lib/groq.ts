import { query, queryOne } from '../db.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function hasGroqKey(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  return trimmed;
}

export async function groqChatJson<T = Record<string, unknown>>(
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
): Promise<{ data: T; model: string; tokensUsed: number | null }> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY não configurada no servidor.');
  }

  const primaryModel = process.env.GROQ_CHAT_MODEL?.trim() || 'llama-3.3-70b-versatile';
  const fallbackModel = 'llama-3.1-8b-instant';
  const modelsToTry =
    primaryModel === fallbackModel ? [primaryModel] : [primaryModel, fallbackModel];

  let lastError: Error | null = null;

  for (const model of modelsToTry) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: options.temperature ?? 0.5,
          max_tokens: options.maxTokens ?? 550,
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(25_000),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const shouldFallback =
          (res.status === 429 || res.status >= 500) && model !== fallbackModel;
        const err = new Error(`Groq API (${res.status}): ${errText.slice(0, 200)}`);
        if (shouldFallback) {
          lastError = err;
          continue;
        }
        throw err;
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
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Falha na comunicação com Groq.');
    }
  }

  throw lastError ?? new Error('Falha ao consultar a Groq API.');
}

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

export async function groqTranscribeAudio(
  audioBlob: Blob,
  filename = 'resposta.webm',
): Promise<{ text: string; model: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY não configurada no servidor.');
  }

  if (audioBlob.size <= 0) {
    throw new Error('Áudio vazio. Grave novamente antes de enviar.');
  }
  if (audioBlob.size > MAX_AUDIO_BYTES) {
    throw new Error('Arquivo de áudio excede o limite de 10 MB.');
  }

  const model = process.env.GROQ_STT_MODEL?.trim() || 'whisper-large-v3-turbo';
  const form = new FormData();
  form.append('file', audioBlob, filename);
  form.append('model', model);
  form.append('language', 'pt');
  form.append('response_format', 'json');

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Groq Whisper (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { text?: string };
  return {
    text: (data.text ?? '').trim(),
    model,
  };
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
