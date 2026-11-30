import { Hono } from 'hono';
import type { AppEnv } from '../auth.js';
import { query, queryOne } from '../db.js';
import {
  checkAiDailyLimit,
  groqChatJson,
  hasGroqKey,
  logAiUsage,
  type ChatMessage,
} from '../lib/groq.js';
import {
  buildOpeningTurn,
  isValidPersonaId,
  isValidSeniorityLevel,
  isValidUuid,
  validateCreateInterviewInput,
} from '../lib/validation.js';
import {
  DEFAULT_TARGET_TURNS,
  getFallbackPersonaSystemPrompt,
  normalizeInterviewerReply,
  normalizeQuickHintReply,
  renderPersonaPrompt,
  renderQuickHintPrompt,
  suggestStageForTurn,
} from '../prompts/builders.js';
import {
  normalizeEvaluationResult,
  renderEvaluatorPrompt,
} from '../prompts/evaluator.js';
import {
  PERSONAS_CATALOG,
  type InterviewStage,
  type PersonaPublicInfo,
} from '../prompts/catalog.js';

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

interviewsRoutes.post('/:id/respond', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  if (!isValidUuid(id)) {
    return c.json({ error: 'Identificador de entrevista inválido.' }, 400);
  }

  if (!hasGroqKey()) {
    return c.json(
      { error: 'IA conversacional indisponível: GROQ_API_KEY não configurada no servidor.' },
      503,
    );
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'JSON inválido.' }, 400);
  }

  const raw = (body ?? {}) as Record<string, unknown>;
  const answer =
    typeof raw.resposta_usuario === 'string' ? raw.resposta_usuario.trim() : '';
  if (answer.length < 1 || answer.length > 8000) {
    return c.json(
      { error: 'A resposta deve ter entre 1 e 8.000 caracteres.' },
      400,
    );
  }

  const tempoRespostaSeg =
    typeof raw.tempo_resposta_seg === 'number' && Number.isFinite(raw.tempo_resposta_seg)
      ? Math.max(0, Math.round(raw.tempo_resposta_seg))
      : null;
  const dicaUsada = Boolean(raw.dica_usada);

  const [limitCheck, interview] = await Promise.all([
    checkAiDailyLimit(user.id),
    queryOne<InterviewRow>(
      `select * from public.interviews where id = $1 and user_id = $2`,
      [id, user.id],
    ),
  ]);
  if (!limitCheck.allowed) {
    return c.json(
      {
        error: `Limite diário de interações de IA atingido (${limitCheck.used}/${limitCheck.limit}).`,
      },
      429,
    );
  }

  if (!interview) {
    return c.json({ error: 'Entrevista não encontrada.' }, 404);
  }
  if (interview.status !== 'em_andamento') {
    return c.json({ error: 'Esta entrevista não está mais em andamento.' }, 400);
  }

  const turns = await query<TurnRow>(
    `select * from public.interview_turns
     where interview_id = $1
     order by ordem asc`,
    [interview.id],
  );
  if (turns.length === 0) {
    return c.json({ error: 'Nenhum turno inicial encontrado para esta entrevista.' }, 500);
  }

  const currentTurn = turns[turns.length - 1];
  const answeredTurn = await queryOne<TurnRow>(
    `update public.interview_turns
     set
       resposta_usuario = $2,
       tempo_resposta_seg = coalesce($3, tempo_resposta_seg),
       dica_usada = dica_usada or $4
     where id = $1
     returning *`,
    [currentTurn.id, answer, tempoRespostaSeg, dicaUsada],
  );

  const personaId = isValidPersonaId(interview.interviewer_id)
    ? interview.interviewer_id
    : 'calmo';
  const nivel = isValidSeniorityLevel(interview.nivel) ? interview.nivel : 'junior';

  const interviewerRow = await queryOne<{ system_prompt: string }>(
    `select system_prompt from public.interviewers where id = $1`,
    [personaId],
  );
  const promptTemplate =
    interviewerRow?.system_prompt || getFallbackPersonaSystemPrompt(personaId);

  const nextOrdem = currentTurn.ordem + 1;
  const fallbackStage = suggestStageForTurn(nextOrdem, DEFAULT_TARGET_TURNS, personaId);

  const systemContent = renderPersonaPrompt(promptTemplate, {
    candidatoNome: user.name,
    empresaVaga: interview.empresa_vaga,
    nivel,
    descricaoVaga: interview.descricao_vaga,
    curriculoUsado: interview.curriculo_usado,
    turnoAtual: nextOrdem,
    totalTurnosAlvo: DEFAULT_TARGET_TURNS,
    etapaSugerida: fallbackStage,
  });

  const messages: ChatMessage[] = [{ role: 'system', content: systemContent }];
  for (const t of turns) {
    messages.push({ role: 'assistant', content: t.pergunta_ia });
    const resp = t.id === currentTurn.id ? answer : t.resposta_usuario;
    if (resp) {
      messages.push({ role: 'user', content: resp });
    }
  }

  try {
    const aiResult = await groqChatJson<Record<string, unknown>>(messages, {
      temperature: 0.6,
      maxTokens: 500,
    });
    const reply = normalizeInterviewerReply(aiResult.data, fallbackStage);
    const shouldEnd = reply.encerrar_entrevista || nextOrdem > DEFAULT_TARGET_TURNS + 2;

    const nextTurn = await queryOne<TurnRow>(
      `insert into public.interview_turns (
         interview_id, ordem, etapa, eh_followup, eh_pegadinha, pergunta_ia, expressao_ia
       ) values ($1, $2, $3, $4, $5, $6, $7)
       returning *`,
      [
        interview.id,
        nextOrdem,
        reply.etapa,
        reply.eh_followup,
        reply.eh_pegadinha,
        reply.fala,
        reply.expressao,
      ],
    );

    let nextStatus = interview.status;
    if (shouldEnd) {
      nextStatus = 'avaliando';
      await queryOne(
        `update public.interviews set status = 'avaliando' where id = $1`,
        [interview.id],
      );
    }

    await logAiUsage({
      userId: user.id,
      interviewId: interview.id,
      action: 'chat',
      model: aiResult.model,
      tokensUsed: aiResult.tokensUsed,
    });

    return c.json({
      answeredTurn: answeredTurn ?? { ...currentTurn, resposta_usuario: answer },
      nextTurn,
      replyMeta: {
        pausa_antes_seg: reply.pausa_antes_seg,
        encerrar_entrevista: shouldEnd,
        dica_interna: reply.dica_interna,
      },
      interviewStatus: nextStatus,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar próxima pergunta.';
    return c.json({ error: message }, 502);
  }
});

interviewsRoutes.post('/:id/hint', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  if (!isValidUuid(id)) {
    return c.json({ error: 'Identificador de entrevista inválido.' }, 400);
  }

  if (!hasGroqKey()) {
    return c.json(
      { error: 'Dica rápida indisponível: GROQ_API_KEY não configurada no servidor.' },
      503,
    );
  }

  const limitCheck = await checkAiDailyLimit(user.id);
  if (!limitCheck.allowed) {
    return c.json(
      { error: `Limite diário de IA atingido (${limitCheck.used}/${limitCheck.limit}).` },
      429,
    );
  }

  const interview = await queryOne<InterviewRow>(
    `select * from public.interviews where id = $1 and user_id = $2`,
    [id, user.id],
  );
  if (!interview) {
    return c.json({ error: 'Entrevista não encontrada.' }, 404);
  }

  const currentTurn = await queryOne<TurnRow>(
    `select * from public.interview_turns
     where interview_id = $1
     order by ordem desc
     limit 1`,
    [interview.id],
  );
  if (!currentTurn) {
    return c.json({ error: 'Nenhum turno ativo encontrado.' }, 404);
  }

  await queryOne(`update public.interview_turns set dica_usada = true where id = $1`, [
    currentTurn.id,
  ]);

  const personaId = isValidPersonaId(interview.interviewer_id)
    ? interview.interviewer_id
    : 'calmo';

  const hintPrompt = renderQuickHintPrompt({
    personaId,
    empresaVaga: interview.empresa_vaga,
    descricaoVaga: interview.descricao_vaga,
    curriculoUsado: interview.curriculo_usado,
    perguntaAtual: currentTurn.pergunta_ia,
  });

  try {
    const aiResult = await groqChatJson<Record<string, unknown>>(
      [{ role: 'system', content: hintPrompt }],
      { temperature: 0.3, maxTokens: 320 },
    );
    const hint = normalizeQuickHintReply(aiResult.data);

    await logAiUsage({
      userId: user.id,
      interviewId: interview.id,
      action: 'hint',
      model: aiResult.model,
      tokensUsed: aiResult.tokensUsed,
    });

    return c.json({ hint });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar dica rápida.';
    return c.json({ error: message }, 502);
  }
});

interviewsRoutes.post('/:id/evaluate', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  if (!isValidUuid(id)) {
    return c.json({ error: 'Identificador de entrevista inválido.' }, 400);
  }

  let body: Record<string, unknown> = {};
  try {
    const parsedBody = await c.req.json();
    if (parsedBody && typeof parsedBody === 'object') {
      body = parsedBody as Record<string, unknown>;
    }
  } catch {
    body = {};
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

  const existingTurns = await query<TurnRow>(
    `select * from public.interview_turns
     where interview_id = $1
     order by ordem asc`,
    [interview.id],
  );

  if (interview.status === 'concluida' && interview.score_precisao !== null) {
    return c.json({ interview, interviewer, turns: existingTurns });
  }

  const answeredTurns = existingTurns.filter(
    (t) => typeof t.resposta_usuario === 'string' && t.resposta_usuario.trim().length > 0,
  );
  if (answeredTurns.length === 0) {
    return c.json(
      { error: 'Responda pelo menos uma pergunta antes de gerar o relatório da entrevista.' },
      400,
    );
  }

  if (!hasGroqKey()) {
    return c.json(
      { error: 'Avaliador indisponível: GROQ_API_KEY não configurada no servidor.' },
      503,
    );
  }

  const limitCheck = await checkAiDailyLimit(user.id);
  if (!limitCheck.allowed) {
    return c.json(
      { error: `Limite diário de IA atingido (${limitCheck.used}/${limitCheck.limit}).` },
      429,
    );
  }

  const duracaoSeg =
    typeof body.duracao_seg === 'number' && Number.isFinite(body.duracao_seg)
      ? Math.max(interview.duracao_seg, Math.round(body.duracao_seg))
      : interview.duracao_seg;

  await queryOne(
    `update public.interviews set status = 'avaliando' where id = $1`,
    [interview.id],
  );

  const personaId = isValidPersonaId(interview.interviewer_id)
    ? interview.interviewer_id
    : 'calmo';
  const nivel = isValidSeniorityLevel(interview.nivel) ? interview.nivel : 'junior';

  const systemPrompt = renderEvaluatorPrompt({
    candidatoNome: user.name,
    empresaVaga: interview.empresa_vaga,
    nivel,
    personaId,
    descricaoVaga: interview.descricao_vaga,
    curriculoUsado: interview.curriculo_usado,
  });

  const transcriptText = answeredTurns
    .map(
      (t) =>
        `[Turno ${t.ordem} | Etapa: ${t.etapa} | Follow-up: ${t.eh_followup ? 'sim' : 'não'} | Pegadinha: ${t.eh_pegadinha ? 'sim' : 'não'}]\nPergunta: ${t.pergunta_ia}\nResposta do Candidato: ${t.resposta_usuario}`,
    )
    .join('\n\n---\n\n');

  try {
    const aiResult = await groqChatJson<Record<string, unknown>>(
      [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Avalie os seguintes turnos da entrevista e retorne o JSON estruturado:\n\n${transcriptText}`,
        },
      ],
      { temperature: 0.25, maxTokens: 2000 },
    );

    const normalized = normalizeEvaluationResult(
      aiResult.data,
      answeredTurns.map((t) => ({
        ordem: t.ordem,
        etapa: t.etapa as InterviewStage,
      })),
    );

    for (const evaluated of normalized.turnos) {
      await queryOne(
        `update public.interview_turns
         set
           classificacao_lance = $3,
           nota_lance = $4,
           star_componentes = $5::jsonb,
           feedback_ia = $6,
           resposta_ideal = $7
         where interview_id = $1 and ordem = $2`,
        [
          interview.id,
          evaluated.ordem,
          evaluated.classificacao_lance,
          evaluated.nota_lance,
          JSON.stringify(evaluated.star_componentes),
          evaluated.feedback_ia,
          evaluated.resposta_ideal,
        ],
      );
    }

    await queryOne(
      `select * from public.finalize_interview(
         $1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8
       )`,
      [
        user.id,
        interview.id,
        normalized.score_precisao,
        normalized.resumo_geral,
        JSON.stringify(normalized.pontos_fortes),
        JSON.stringify(normalized.pontos_melhoria),
        JSON.stringify(normalized.metricas_lances),
        duracaoSeg,
      ],
    );

    await logAiUsage({
      userId: user.id,
      interviewId: interview.id,
      action: 'evaluate',
      model: aiResult.model,
      tokensUsed: aiResult.tokensUsed,
    });

    const updatedInterview = await queryOne<InterviewRow>(
      `select * from public.interviews where id = $1 and user_id = $2`,
      [interview.id, user.id],
    );
    const updatedTurns = await query<TurnRow>(
      `select * from public.interview_turns where interview_id = $1 order by ordem asc`,
      [interview.id],
    );

    return c.json({
      interview: updatedInterview ?? interview,
      interviewer,
      turns: updatedTurns,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar relatório.';
    return c.json({ error: message }, 502);
  }
});
