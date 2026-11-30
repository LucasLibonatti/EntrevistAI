import { Hono } from 'hono';
import { getOptionalUser, type AppEnv } from '../auth.js';
import { logAiUsage } from '../lib/groq.js';
import { synthesizeSpeech, transcribeAudioMultiProvider } from '../lib/voice.js';
import { isValidPersonaId, isValidUuid } from '../lib/validation.js';
import type { PersonaId } from '../prompts/catalog.js';

export const aiRoutes = new Hono<AppEnv>();
export const publicTtsRoute = new Hono();

const TTS_WINDOW_MS = 60_000;
const TTS_MAX_PER_WINDOW = 30;
const ttsRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkTtsIpLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ttsRateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    ttsRateBuckets.set(ip, { count: 1, resetAt: now + TTS_WINDOW_MS });
    return true;
  }
  if (entry.count >= TTS_MAX_PER_WINDOW) {
    return false;
  }
  entry.count += 1;
  return true;
}

aiRoutes.post('/stt', async (c) => {
  const user = c.get('user');
  let formData: FormData;
  try {
    formData = await c.req.formData();
  } catch {
    return c.json({ error: 'Envie o áudio usando multipart/form-data.' }, 400);
  }

  const audioEntry = formData.get('audio');
  if (!audioEntry || typeof audioEntry === 'string') {
    return c.json({ error: 'Arquivo de áudio ausente no campo "audio".' }, 400);
  }

  const interviewIdRaw = formData.get('interview_id');
  const interviewId =
    typeof interviewIdRaw === 'string' && isValidUuid(interviewIdRaw) ? interviewIdRaw : null;

  const filename =
    'name' in audioEntry && typeof audioEntry.name === 'string'
      ? audioEntry.name
      : 'resposta.webm';

  try {
    const result = await transcribeAudioMultiProvider(audioEntry, filename);
    await logAiUsage({
      userId: user.id,
      interviewId,
      action: 'stt',
      model: `${result.provider}:${result.model}`,
    });

    return c.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao transcrever o áudio.';
    const status = message.includes('excede') || message.includes('vazio')
      ? 400
      : message.includes('Nenhum provedor')
        ? 503
        : 502;
    return c.json({ error: message }, status);
  }
});

publicTtsRoute.post('/', async (c) => {
  const ip =
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip') ||
    'local';

  if (!checkTtsIpLimit(ip)) {
    return c.json({ error: 'Muitas solicitações de voz. Aguarde um instante.' }, 429);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'JSON inválido para síntese de voz.' }, 400);
  }

  const raw = (body ?? {}) as Record<string, unknown>;
  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  if (text.length < 1 || text.length > 1500) {
    return c.json({ error: 'O texto para voz deve ter entre 1 e 1.500 caracteres.' }, 400);
  }

  const personaId: PersonaId =
    typeof raw.persona_id === 'string' && isValidPersonaId(raw.persona_id)
      ? raw.persona_id
      : 'calmo';

  const interviewId =
    typeof raw.interview_id === 'string' && isValidUuid(raw.interview_id)
      ? raw.interview_id
      : null;

  try {
    const [result, user] = await Promise.all([
      synthesizeSpeech(text, personaId),
      getOptionalUser(c),
    ]);
    if (user) {
      await logAiUsage({
        userId: user.id,
        interviewId,
        action: 'tts',
        model: `${result.provider}:${result.voice}`,
      });
    }

    return new Response(Buffer.from(result.audio), {
      status: 200,
      headers: {
        'Content-Type': result.contentType,
        'X-TTS-Provider': result.provider,
        'X-TTS-Voice': result.voice,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro na síntese de voz.';
    return c.json({ error: message }, 502);
  }
});
