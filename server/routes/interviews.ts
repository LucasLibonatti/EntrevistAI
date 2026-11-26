import { Hono } from 'hono';
import type { AppEnv } from '../auth.js';
import { query, queryOne } from '../db.js';
import {
  buildOpeningTurn,
  isValidUuid,
  validateCreateInterviewInput,
} from '../lib/validation.js';
import { PERSONAS_CATALOG, type PersonaPublicInfo } from '../prompts/catalog.js';

interface InterviewRow {
  id: string;
  user_id: string;
  interviewer_id: string;
  empresa_vaga: string;
  nivel: string;
  descricao_vaga: string;
  curriculo_usado: string;
  status: string;
  score_precisao: number | null;
  resumo_geral: string | null;
  pontos_fortes: string[];
  pontos_melhoria: string[];
  metricas_lances: Record<string, number>;
  duracao_seg: number;
  started_at: string;
  finished_at: string | null;
  created_at: string;
  interviewer_nome?: string;
  interviewer_titulo?: string;
  nivel_pressao?: number;
}

interface TurnRow {
  id: string;
  interview_id: string;
  ordem: number;
  etapa: string;
  eh_followup: boolean;
  eh_pegadinha: boolean;
  pergunta_ia: string;
  expressao_ia: string;
  resposta_usuario: string | null;
  tempo_resposta_seg: number | null;
  classificacao_lance: string | null;
  nota_lance: number | null;
  star_componentes: Record<string, boolean> | null;
  feedback_ia: string | null;
  resposta_ideal: string | null;
  dica_usada: boolean;
  created_at: string;
}

const ALLOWED_STATUS_UPDATES = new Set(['em_andamento', 'avaliando', 'cancelada']);

export const interviewsRoutes = new Hono<AppEnv>();

interviewsRoutes.get('/', async (c) => {
  const user = c.get('user');
  const interviews = await query<InterviewRow>(
    `select i.id, i.user_id, i.interviewer_id, i.empresa_vaga, i.nivel,
            i.status, i.score_precisao, i.resumo_geral, i.metricas_lances,
            i.duracao_seg, i.started_at, i.finished_at, i.created_at,
            iv.nome as interviewer_nome, iv.titulo as interviewer_titulo,
            iv.nivel_pressao
     from public.interviews i
     join public.interviewers iv on iv.id = i.interviewer_id
     where i.user_id = $1
     order by i.created_at desc
     limit 50`,
    [user.id],
  );

  return c.json({ interviews });
});

interviewsRoutes.post('/', async (c) => {
  const user = c.get('user');
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'JSON inválido ao criar entrevista.' }, 400);
  }

  const parsed = validateCreateInterviewInput(body);
  if (!parsed.ok) {
    return c.json({ error: parsed.error }, 400);
  }

  const input = parsed.data;

  await queryOne(
    `insert into public.profiles (id, nome, email, avatar_url)
     values ($1, $2, $3, $4)
     on conflict (id) do nothing`,
    [user.id, user.name, user.email, user.image ?? null],
  );

  if (input.salvar_curriculo_padrao) {
    await queryOne(
      `update public.profiles
       set curriculo_padrao = $2, updated_at = now()
       where id = $1`,
      [user.id, input.curriculo_usado],
    );
  }

  const interview = await queryOne<InterviewRow>(
    `insert into public.interviews (
       user_id, interviewer_id, empresa_vaga, nivel, descricao_vaga, curriculo_usado
     ) values ($1, $2, $3, $4, $5, $6)
     returning *`,
    [
      user.id,
      input.interviewer_id,
      input.empresa_vaga,
      input.nivel,
      input.descricao_vaga,
      input.curriculo_usado,
    ],
  );

  if (!interview) {
    return c.json({ error: 'Não foi possível criar a sessão de entrevista.' }, 500);
  }

  const opening = buildOpeningTurn(input.interviewer_id, user.name, input.empresa_vaga);
  const firstTurn = await queryOne<TurnRow>(
    `insert into public.interview_turns (
       interview_id, ordem, etapa, eh_followup, eh_pegadinha, pergunta_ia, expressao_ia
     ) values ($1, 1, $2, false, false, $3, $4)
     returning *`,
    [interview.id, opening.etapa, opening.pergunta_ia, opening.expressao_ia],
  );

  const interviewer =
    (await queryOne<PersonaPublicInfo>(
      `select id, nome, personalidade, titulo, nivel_pressao, descricao,
              avatar_url, voice_id, perguntas_por_hora_min, perguntas_por_hora_max,
              silencio_estrategico_seg
       from public.interviewers
       where id = $1`,
      [input.interviewer_id],
    )) ?? PERSONAS_CATALOG.find((p) => p.id === input.interviewer_id)!;

  return c.json(
    {
      interview,
      interviewer,
      turns: firstTurn ? [firstTurn] : [],
      openingHint: opening.dica_interna,
    },
    201,
  );
});

interviewsRoutes.get('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  if (!isValidUuid(id)) {
    return c.json({ error: 'Identificador de entrevista inválido.' }, 400);
  }

  const interview = await queryOne<InterviewRow>(
    `select * from public.interviews where id = $1 and user_id = $2`,
    [id, user.id],
  );
  if (!interview) {
    return c.json({ error: 'Entrevista não encontrada.' }, 404);
  }

  const interviewer =
    (await queryOne<PersonaPublicInfo>(
      `select id, nome, personalidade, titulo, nivel_pressao, descricao,
              avatar_url, voice_id, perguntas_por_hora_min, perguntas_por_hora_max,
              silencio_estrategico_seg
       from public.interviewers
       where id = $1`,
      [interview.interviewer_id],
    )) ?? PERSONAS_CATALOG.find((p) => p.id === interview.interviewer_id)!;

  const turns = await query<TurnRow>(
    `select * from public.interview_turns
     where interview_id = $1
     order by ordem asc`,
    [interview.id],
  );

  return c.json({ interview, interviewer, turns });
});

interviewsRoutes.patch('/:id/status', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  if (!isValidUuid(id)) {
    return c.json({ error: 'Identificador de entrevista inválido.' }, 400);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'JSON inválido.' }, 400);
  }

  const raw = (body ?? {}) as Record<string, unknown>;
  if (typeof raw.status !== 'string' || !ALLOWED_STATUS_UPDATES.has(raw.status)) {
    return c.json({ error: 'Status inválido para atualização.' }, 400);
  }

  const duracaoSeg =
    typeof raw.duracao_seg === 'number' && Number.isFinite(raw.duracao_seg)
      ? Math.max(0, Math.round(raw.duracao_seg))
      : 0;

  const interview = await queryOne<InterviewRow>(
    `update public.interviews
     set
       status = $3,
       duracao_seg = greatest(duracao_seg, $4),
       finished_at = case when $3 = 'cancelada' then coalesce(finished_at, now()) else finished_at end
     where id = $1 and user_id = $2
     returning *`,
    [id, user.id, raw.status, duracaoSeg],
  );

  if (!interview) {
    return c.json({ error: 'Entrevista não encontrada.' }, 404);
  }

  return c.json({ interview });
});
