import { Hono } from 'hono';
import type { AppEnv } from '../auth.js';
import { queryOne } from '../db.js';
import { validateProfileUpdate } from '../lib/validation.js';

interface ProfileRow {
  id: string;
  nome: string | null;
  email: string | null;
  avatar_url: string | null;
  curriculo_padrao: string | null;
  cargo_alvo: string | null;
  created_at: string;
  updated_at: string;
}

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
    `select id, nome, email, avatar_url, curriculo_padrao, cargo_alvo, created_at, updated_at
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
    return c.json({ error: 'JSON inválido na atualização do perfil.' }, 400);
  }

  const parsed = validateProfileUpdate(body);
  if (!parsed.ok) {
    return c.json({ error: parsed.error }, 400);
  }

  await ensureProfile(user.id, user.name, user.email, user.image);

  const { nome, cargo_alvo, curriculo_padrao } = parsed.data;
  const profile = await queryOne<ProfileRow>(
    `update public.profiles
     set
       nome = coalesce($2, nome),
       cargo_alvo = case when $3::boolean then $4 else cargo_alvo end,
       curriculo_padrao = case when $5::boolean then $6 else curriculo_padrao end,
       updated_at = now()
     where id = $1
     returning id, nome, email, avatar_url, curriculo_padrao, cargo_alvo, created_at, updated_at`,
    [
      user.id,
      nome ?? null,
      'cargo_alvo' in parsed.data,
      cargo_alvo ?? null,
      'curriculo_padrao' in parsed.data,
      curriculo_padrao ?? null,
    ],
  );

  return c.json({ profile });
});
