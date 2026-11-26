import { Hono } from 'hono';
import type { AppEnv } from '../auth.js';
import { groqTranscribeAudio, hasGroqKey, logAiUsage } from '../lib/groq.js';
import { isValidUuid } from '../lib/validation.js';

export const aiRoutes = new Hono<AppEnv>();

aiRoutes.post('/stt', async (c) => {
  if (!hasGroqKey()) {
    return c.json(
      { error: 'Transcrição indisponível: GROQ_API_KEY não configurada no servidor.' },
      503,
    );
  }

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

  const filename = 'name' in audioEntry && typeof audioEntry.name === 'string'
    ? audioEntry.name
    : 'resposta.webm';

  try {
    const result = await groqTranscribeAudio(audioEntry, filename);
    await logAiUsage({
      userId: user.id,
      interviewId,
      action: 'stt',
      model: result.model,
    });

    return c.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao transcrever o áudio.';
    const status = message.includes('excede') || message.includes('vazio') ? 400 : 502;
    return c.json({ error: message }, status);
  }
});
