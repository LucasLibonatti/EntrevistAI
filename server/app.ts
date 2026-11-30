import { Hono } from 'hono';
import { getAuth, getOptionalUser, requireAuth, type AppEnv } from './auth.js';
import { query } from './db.js';
import { apiError, TERMS_VERSION } from './lib/aiGuard.js';
import { getVoiceCapabilities } from './lib/voice.js';
import { PERSONAS_CATALOG, type PersonaPublicInfo } from './prompts/catalog.js';
import { profileRoutes } from './routes/profile.js';
import { interviewsRoutes } from './routes/interviews.js';
import { aiRoutes, publicTtsRoute } from './routes/ai.js';
import { supportRoutes } from './routes/support.js';

export const app = new Hono().basePath('/api');

app.get('/health', (c) => {
  return c.json({
    ok: true,
    service: 'entrevistai',
    db: Boolean(process.env.DATABASE_URL),
    groq: Boolean(process.env.GROQ_API_KEY),
    emailVerification: Boolean(process.env.RESEND_API_KEY?.trim()),
    termsVersion: TERMS_VERSION,
    voice: getVoiceCapabilities(),
    authProviders: {
      google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    },
  });
});

app.get('/interviewers', async (c) => {
  if (!process.env.DATABASE_URL) {
    return c.json({ source: 'catalog', interviewers: PERSONAS_CATALOG });
  }

  try {
    const rows = await query<PersonaPublicInfo>(
      `select id, nome, personalidade, titulo, nivel_pressao, descricao,
              avatar_url, voice_id, perguntas_por_hora_min, perguntas_por_hora_max,
              silencio_estrategico_seg
       from public.interviewers
       where ativo = true
       order by nivel_pressao asc`,
    );

    if (rows.length > 0) {
      return c.json({ source: 'database', interviewers: rows });
    }
  } catch (err) {
    console.warn('[EntrevistAI API] Fallback para catálogo local em /interviewers:', err);
  }

  return c.json({ source: 'catalog', interviewers: PERSONAS_CATALOG });
});

// Sessão opcional pública (retorna 200 sem 401 no console quando deslogado)
app.get('/session', async (c) => {
  const user = await getOptionalUser(c);
  return c.json({ user });
});

// TTS gratuito com Edge Neural disponível também no Modo Local
app.route('/ai/tts', publicTtsRoute);

// Suporte ao cliente (público ou autenticado)
app.route('/support', supportRoutes);

// Better Auth (E-mail/Senha + Google/GitHub OAuth)
app.on(['POST', 'GET'], '/auth/*', async (c) => {
  if (!process.env.DATABASE_URL) {
    return c.json(
      apiError('ENT-DB-503', 'Banco de dados ainda não configurado (DATABASE_URL ausente).'),
      503,
    );
  }
  return await getAuth().handler(c.req.raw);
});

// Rotas autenticadas
const authed = new Hono<AppEnv>();
authed.use('*', requireAuth);
authed.get('/me', (c) => c.json({ user: c.get('user') }));
authed.route('/profile', profileRoutes);
authed.route('/interviews', interviewsRoutes);
authed.route('/ai', aiRoutes);

app.route('/', authed);

app.onError((err, c) => {
  console.error('[EntrevistAI API] Unhandled error:', err);
  return c.json(
    apiError('ENT-500', 'Erro interno do servidor. Tente novamente em instantes.'),
    500,
  );
});
