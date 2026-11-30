import { Hono } from 'hono';
import { getOptionalUser } from '../auth.js';
import { queryOne } from '../db.js';
import { apiError, checkBurstRateLimit, sanitizeUntrustedText } from '../lib/aiGuard.js';

const VALID_CATEGORIES = new Set(['bug', 'duvida', 'lgpd', 'abuso', 'conta']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const supportRoutes = new Hono();

supportRoutes.post('/', async (c) => {
  const ip =
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip') ||
    'local';

  const burst = checkBurstRateLimit(`support:${ip}`, 5, 10 * 60_000);
  if (!burst.allowed) {
    return c.json(
      apiError(
        'ENT-SUP-429',
        `Muitas mensagens enviadas. Aguarde ${burst.retryAfterSec}s para tentar novamente.`,
      ),
      429,
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await c.req.json();
    if (!parsed || typeof parsed !== 'object') {
      return c.json(apiError('ENT-SUP-400', 'Dados de suporte inválidos.'), 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return c.json(apiError('ENT-SUP-400', 'JSON inválido no formulário de suporte.'), 400);
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : 'duvida';
  const subject = typeof body.subject === 'string' ? sanitizeUntrustedText(body.subject, 160) : '';
  const message = typeof body.message === 'string' ? sanitizeUntrustedText(body.message, 3000) : '';
  const errorCode =
    typeof body.error_code === 'string' ? sanitizeUntrustedText(body.error_code, 60) || null : null;

  if (!EMAIL_RE.test(email) || email.length > 200) {
    return c.json(apiError('ENT-SUP-400', 'Informe um e-mail válido para retorno.'), 400);
  }
  if (!VALID_CATEGORIES.has(category)) {
    return c.json(apiError('ENT-SUP-400', 'Categoria de atendimento inválida.'), 400);
  }
  if (subject.length < 4) {
    return c.json(apiError('ENT-SUP-400', 'Informe um assunto com pelo menos 4 caracteres.'), 400);
  }
  if (message.length < 15) {
    return c.json(
      apiError('ENT-SUP-400', 'Descreva o ocorrido com pelo menos 15 caracteres.'),
      400,
    );
  }

  const protocol = `SUP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const user = await getOptionalUser(c);

  let stored = false;
  if (process.env.DATABASE_URL) {
    try {
      await queryOne(
        `insert into public.support_tickets
           (protocol, user_id, email, category, subject, message, error_code)
         values ($1, $2, $3, $4, $5, $6, $7)
         returning id`,
        [protocol, user?.id ?? null, email, category, subject, message, errorCode],
      );
      stored = true;
    } catch (err) {
      console.warn('[EntrevistAI Support] Não foi possível gravar ticket no banco:', err);
    }
  }

  return c.json(
    {
      ok: true,
      protocol,
      stored,
    },
    201,
  );
});
