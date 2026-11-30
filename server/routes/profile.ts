import { Hono } from 'hono';
import { getAuth, type AppEnv } from '../auth.js';
import { query, queryOne } from '../db.js';
import { apiError, maskSensitivePii, TERMS_VERSION } from '../lib/aiGuard.js';
import { validateProfileUpdate } from '../lib/validation.js';

interface ProfileRow {
  id: string;
  nome: string | null;
  email: string | null;
  avatar_url: string | null;
  curriculo_padrao: string | null;
  cargo_alvo: string | null;
  terms_version: string | null;
  terms_accepted_at: string | null;
  privacy_accepted_at: string | null;
  created_at: string;
  updated_at: string;
}

const PROFILE_COLUMNS = `id, nome, email, avatar_url, curriculo_padrao, cargo_alvo, terms_version, terms_accepted_at, privacy_accepted_at, created_at, updated_at`;

export const profileRoutes = new Hono<AppEnv>();

async function ensureProfile(userId: string, name: string, email: string, image?: string | null) {
  await queryOne(
    `insert into public.profiles (id, nome, email, avatar_url)
     values ($1, $2, $3, $4)
     on conflict (id) do nothing`,
    [userId, name, email, image ?? null],
  );
}

profileRoutes.get('/', async (c) => {
  const user = c.get('user');
  await ensureProfile(user.id, user.name, user.email, user.image);

  const profile = await queryOne<ProfileRow>(
    `select ${PROFILE_COLUMNS}
     from public.profiles
     where id = $1`,
    [user.id],
  );

  return c.json({ profile });
});

profileRoutes.patch('/', async (c) => {
  const user = c.get('user');
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json(apiError('ENT-PROF-400', 'JSON inválido na atualização do perfil.'), 400);
  }

  const parsed = validateProfileUpdate(body);
  if (!parsed.ok) {
    return c.json(apiError('ENT-PROF-400', parsed.error), 400);
  }

  await ensureProfile(user.id, user.name, user.email, user.image);

  const { nome, cargo_alvo, curriculo_padrao, avatar_url } = parsed.data;
  const sanitizedResume =
    typeof curriculo_padrao === 'string' ? maskSensitivePii(curriculo_padrao) : curriculo_padrao;

  const profile = await queryOne<ProfileRow>(
    `update public.profiles
     set
       nome = coalesce($2, nome),
       cargo_alvo = case when $3::boolean then $4 else cargo_alvo end,
       curriculo_padrao = case when $5::boolean then $6 else curriculo_padrao end,
       avatar_url = case when $7::boolean then $8 else avatar_url end,
       updated_at = now()
     where id = $1
     returning ${PROFILE_COLUMNS}`,
    [
      user.id,
      nome ?? null,
      'cargo_alvo' in parsed.data,
      cargo_alvo ?? null,
      'curriculo_padrao' in parsed.data,
      sanitizedResume ?? null,
      'avatar_url' in parsed.data,
      avatar_url ?? null,
    ],
  );

  if (nome !== undefined || 'avatar_url' in parsed.data) {
    await queryOne(
      `update public."user"
       set
         name = coalesce($2, name),
         image = case when $3::boolean then $4 else image end,
         "updatedAt" = now()
       where id = $1`,
      [user.id, nome ?? null, 'avatar_url' in parsed.data, avatar_url ?? null],
    ).catch(() => {});
  }

  return c.json({ profile });
});

profileRoutes.post('/consent', async (c) => {
  const user = c.get('user');
  await ensureProfile(user.id, user.name, user.email, user.image);

  const profile = await queryOne<ProfileRow>(
    `update public.profiles
     set
       terms_version = $2,
       terms_accepted_at = now(),
       privacy_accepted_at = now(),
       updated_at = now()
     where id = $1
     returning ${PROFILE_COLUMNS}`,
    [user.id, TERMS_VERSION],
  );

  return c.json({ profile, terms_version: TERMS_VERSION });
});

profileRoutes.get('/export', async (c) => {
  const user = c.get('user');
  await ensureProfile(user.id, user.name, user.email, user.image);

  const [profile, interviews, turns, aiSummary] = await Promise.all([
    queryOne<ProfileRow>(`select ${PROFILE_COLUMNS} from public.profiles where id = $1`, [user.id]),
    query(
      `select id, interviewer_id, empresa_vaga, nivel, descricao_vaga, curriculo_usado,
              status, score_precisao, resumo_geral, pontos_fortes, pontos_melhoria,
              metricas_lances, duracao_seg, started_at, finished_at, created_at
       from public.interviews
       where user_id = $1
       order by created_at desc`,
      [user.id],
    ),
    query(
      `select t.id, t.interview_id, t.ordem, t.etapa, t.pergunta_ia, t.resposta_usuario,
              t.tempo_resposta_seg, t.classificacao_lance, t.nota_lance,
              t.star_componentes, t.feedback_ia, t.resposta_ideal, t.created_at
       from public.interview_turns t
       join public.interviews i on i.id = t.interview_id
       where i.user_id = $1
       order by t.interview_id, t.ordem asc`,
      [user.id],
    ),
    query(
      `select action, count(*)::int as total
       from public.ai_log
       where user_id = $1
       group by action`,
      [user.id],
    ),
  ]);

  return c.json({
    exported_at: new Date().toISOString(),
    lgpd_notice:
      'Exportação dos dados pessoais tratados pelo EntrevistAI conforme LGPD Art. 18, II e V.',
    account: {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerified,
    },
    profile,
    interviews,
    turns,
    ai_usage_summary: aiSummary,
  });
});

profileRoutes.delete('/account', async (c) => {
  const user = c.get('user');
  let body: Record<string, unknown> = {};
  try {
    const parsed = await c.req.json();
    if (parsed && typeof parsed === 'object') {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    body = {};
  }

  const confirm = typeof body.confirm === 'string' ? body.confirm.trim().toUpperCase() : '';
  if (confirm !== 'EXCLUIR' && confirm !== 'DELETE') {
    return c.json(
      apiError('ENT-DEL-400', 'Digite EXCLUIR para confirmar a remoção definitiva da conta.'),
      400,
    );
  }

  try {
    await getAuth().api.signOut({ headers: c.req.raw.headers }).catch(() => {});
  } catch {
    // proceed with account deletion
  }

  await queryOne(`delete from public."user" where id = $1 returning id`, [user.id]);

  c.header('Set-Cookie', 'better-auth.session_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
  c.header(
    'Set-Cookie',
    '__Secure-better-auth.session_token=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax',
    { append: true },
  );

  return c.json({ deleted: true });
});
