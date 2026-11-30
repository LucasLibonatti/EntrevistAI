import type {
  AuthUser,
  AvatarExpression,
  CreateInterviewPayload,
  InterviewDetail,
  InterviewerInfo,
  InterviewStage,
  InterviewStatus,
  InterviewSummary,
  InterviewTurn,
  MoveClassification,
  PersonaId,
  QuickHintReply,
  RespondTurnResponse,
  UserProfile,
} from '../types/interview';

const STORAGE_KEY = 'entrevistai_demo_v1';

interface StoredInterviewRecord {
  interview: InterviewDetail;
  interviewer: InterviewerInfo;
  turns: InterviewTurn[];
}

interface DemoState {
  user: AuthUser | null;
  profile: UserProfile | null;
  interviews: StoredInterviewRecord[];
}

function readState(): DemoState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { user: null, profile: null, interviews: [] };
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    return {
      user: parsed.user ?? null,
      profile: parsed.profile ?? null,
      interviews: Array.isArray(parsed.interviews) ? parsed.interviews : [],
    };
  } catch {
    return { user: null, profile: null, interviews: [] };
  }
}

function writeState(state: DemoState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors in demo mode
  }
}

export const FALLBACK_INTERVIEWERS: InterviewerInfo[] = [
  {
    id: 'calmo',
    nome: 'O Calmo',
    personalidade: 'calmo',
    titulo: 'RH / Tech Recruiter',
    nivel_pressao: 1,
    descricao:
      'Amigável e acolhedor. Foca em soft skills, trajetória e fit cultural, reformulando perguntas com calma se você travar.',
    avatar_url: '/avatars/calmo',
    voice_id: 'pt-BR-calm',
    perguntas_por_hora_min: 8,
    perguntas_por_hora_max: 10,
    silencio_estrategico_seg: 3,
  },
  {
    id: 'curioso',
    nome: 'O Curioso',
    personalidade: 'curioso',
    titulo: 'Tech Lead Investigativo',
    nivel_pressao: 2,
    descricao:
      'Analítico e investigativo. Explora seus projetos do currículo e questiona a fundo decisões técnicas e arquiteturais.',
    avatar_url: '/avatars/curioso',
    voice_id: 'pt-BR-curious',
    perguntas_por_hora_min: 12,
    perguntas_por_hora_max: 15,
    silencio_estrategico_seg: 3,
  },
  {
    id: 'desafiador',
    nome: 'O Desafiador',
    personalidade: 'desafiador',
    titulo: 'Engenheiro Sênior',
    nivel_pressao: 3,
    descricao:
      'Direto e exigente. Cruza requisitos da vaga com lacunas do currículo, cobra métricas concretas e usa silêncios estratégicos.',
    avatar_url: '/avatars/desafiador',
    voice_id: 'pt-BR-firm',
    perguntas_por_hora_min: 10,
    perguntas_por_hora_max: 12,
    silencio_estrategico_seg: 5,
  },
  {
    id: 'provocador',
    nome: 'O Provocador',
    personalidade: 'provocador',
    titulo: 'Stress Test / Cético',
    nivel_pressao: 4,
    descricao:
      'Cético e incisivo. Desmonta respostas ensaiadas, usa inversões de clichê e dilemas sob pressão para testar compostura.',
    avatar_url: '/avatars/provocador',
    voice_id: 'pt-BR-skeptic',
    perguntas_por_hora_min: 8,
    perguntas_por_hora_max: 10,
    silencio_estrategico_seg: 7,
  },
];

function buildLocalOpeningTurn(
  personaId: PersonaId,
  candidateName: string,
  companyRole: string,
): { pergunta_ia: string; expressao_ia: AvatarExpression; dica_interna: string } {
  const firstName = candidateName.trim().split(/\s+/)[0] || 'candidato';
  switch (personaId) {
    case 'calmo':
      return {
        pergunta_ia: `Olá, ${firstName}! Obrigado por estar aqui hoje para conversarmos sobre a vaga de ${companyRole}. Fique à vontade, não precisa ter pressa. Para começarmos, me fala um pouco sobre você e sua trajetória até aqui?`,
        expressao_ia: 'sorriso',
        dica_interna:
          'Apresente sua trajetória em até 2 minutos conectando sua experiência atual diretamente ao que a vaga pede.',
      };
    case 'curioso':
      return {
        pergunta_ia: `Oi, ${firstName}, tudo bem? Obrigado pelo tempo para falarmos sobre ${companyRole}. Eu gosto de começar entendendo a lógica por trás das suas escolhas. Me conta um resumo da sua trajetória e o que despertou seu interesse técnico por essa posição?`,
        expressao_ia: 'pensativo',
        dica_interna:
          'Mostre raciocínio claro: conecte seus projetos reais aos desafios técnicos da vaga.',
      };
    case 'desafiador':
      return {
        pergunta_ia: `Olá, ${firstName}. Vamos direto ao ponto para avaliar sua aderência a ${companyRole}. Me resume sua trajetória focando no que você realmente construiu e entregou de concreto até hoje.`,
        expressao_ia: 'serio',
        dica_interna:
          'Evite adjetivos genéricos. Cite projetos concretos, seu papel individual e resultados mensuráveis.',
      };
    case 'provocador':
      return {
        pergunta_ia: `Oi, ${firstName}. Já aviso que não costumo me impressionar com discurso pronto de entrevista. Esquece a biografia decorada: quem é você na prática quando o projeto aperta em ${companyRole}, e por que eu deveria continuar essa conversa com você?`,
        expressao_ia: 'cetico',
        dica_interna:
          'Mantenha a calma e responda com autenticidade usando um fato real da sua experiência.',
      };
  }
}

export function getDemoUser(): AuthUser | null {
  return readState().user;
}

export function setDemoUser(name: string): AuthUser {
  const cleanName = name.trim() || 'Candidato Demo';
  const state = readState();
  const user: AuthUser = {
    id: 'demo-local-user',
    name: cleanName,
    email: 'demo@entrevistai.local',
    image: state.profile?.avatar_url ?? null,
    emailVerified: true,
  };
  const profile: UserProfile = state.profile ?? {
    id: user.id,
    nome: cleanName,
    email: user.email,
    avatar_url: null,
    curriculo_padrao: null,
    cargo_alvo: null,
    terms_version: null,
    terms_accepted_at: null,
    privacy_accepted_at: null,
  };
  profile.nome = cleanName;
  writeState({ ...state, user, profile });
  return user;
}

export function clearDemoUser() {
  const state = readState();
  writeState({ ...state, user: null });
}

export function getDemoProfile(): UserProfile | null {
  return readState().profile;
}

export function saveDemoProfile(patch: Partial<UserProfile>): UserProfile | null {
  const state = readState();
  if (!state.user) return null;
  const current: UserProfile = state.profile ?? {
    id: state.user.id,
    nome: state.user.name,
    email: state.user.email,
    avatar_url: null,
    curriculo_padrao: null,
    cargo_alvo: null,
    terms_version: null,
    terms_accepted_at: null,
    privacy_accepted_at: null,
  };
  const next = { ...current, ...patch };
  const nextUser: AuthUser = {
    ...state.user,
    name: next.nome || state.user.name,
    image: next.avatar_url !== undefined ? next.avatar_url : state.user.image,
  };
  writeState({ ...state, user: nextUser, profile: next });
  return next;
}

export function acceptDemoConsent(version = '2026-11'): UserProfile | null {
  const now = new Date().toISOString();
  return saveDemoProfile({
    terms_version: version,
    terms_accepted_at: now,
    privacy_accepted_at: now,
  });
}

export function exportDemoData(): Record<string, unknown> {
  const state = readState();
  return {
    exported_at: new Date().toISOString(),
    mode: 'local_browser',
    account: state.user,
    profile: state.profile,
    interviews: state.interviews.map((i) => ({ ...i.interview, turns: i.turns })),
  };
}

export function deleteDemoAccount() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage delete error
  }
}

export function listDemoInterviews(): InterviewSummary[] {
  return readState()
    .interviews.map((item) => ({
      ...item.interview,
      interviewer_nome: item.interviewer.nome,
      interviewer_titulo: item.interviewer.titulo,
      nivel_pressao: item.interviewer.nivel_pressao,
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getDemoInterview(id: string): StoredInterviewRecord | null {
  return readState().interviews.find((item) => item.interview.id === id) ?? null;
}

export function createDemoInterview(
  payload: CreateInterviewPayload,
  interviewer: InterviewerInfo,
): StoredInterviewRecord {
  const state = readState();
  const userName = state.user?.name ?? 'Candidato';
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const opening = buildLocalOpeningTurn(payload.interviewer_id, userName, payload.empresa_vaga);

  const interview: InterviewDetail = {
    id,
    user_id: state.user?.id ?? 'demo-local-user',
    interviewer_id: payload.interviewer_id,
    empresa_vaga: payload.empresa_vaga.trim(),
    nivel: payload.nivel,
    descricao_vaga: payload.descricao_vaga.trim(),
    curriculo_usado: payload.curriculo_usado.trim(),
    status: 'em_andamento',
    score_precisao: null,
    resumo_geral: null,
    pontos_fortes: [],
    pontos_melhoria: [],
    metricas_lances: {},
    duracao_seg: 0,
    started_at: now,
    finished_at: null,
    created_at: now,
    interviewer_nome: interviewer.nome,
    interviewer_titulo: interviewer.titulo,
    nivel_pressao: interviewer.nivel_pressao,
  };

  const firstTurn: InterviewTurn = {
    id: crypto.randomUUID(),
    interview_id: id,
    ordem: 1,
    etapa: 'abertura',
    eh_followup: false,
    eh_pegadinha: false,
    pergunta_ia: opening.pergunta_ia,
    expressao_ia: opening.expressao_ia,
    resposta_usuario: null,
    tempo_resposta_seg: null,
    classificacao_lance: null,
    nota_lance: null,
    star_componentes: null,
    feedback_ia: null,
    resposta_ideal: null,
    dica_usada: false,
    dica_interna: opening.dica_interna,
    created_at: now,
  };

  const record: StoredInterviewRecord = { interview, interviewer, turns: [firstTurn] };

  let nextProfile = state.profile;
  if (payload.salvar_curriculo_padrao && nextProfile) {
    nextProfile = { ...nextProfile, curriculo_padrao: payload.curriculo_usado.trim() };
  }

  writeState({
    ...state,
    profile: nextProfile,
    interviews: [record, ...state.interviews],
  });

  return record;
}

export function updateDemoInterviewStatus(
  id: string,
  status: InterviewStatus,
  duracaoSeg: number,
): InterviewDetail | null {
  const state = readState();
  const idx = state.interviews.findIndex((item) => item.interview.id === id);
  if (idx === -1) return null;

  const target = state.interviews[idx];
  const updated: InterviewDetail = {
    ...target.interview,
    status,
    duracao_seg: Math.max(target.interview.duracao_seg, Math.round(duracaoSeg)),
    finished_at:
      status === 'cancelada' || status === 'concluida'
        ? target.interview.finished_at ?? new Date().toISOString()
        : target.interview.finished_at,
  };

  const nextList = [...state.interviews];
  nextList[idx] = { ...target, interview: updated };
  writeState({ ...state, interviews: nextList });
  return updated;
}

const DEMO_STAGE_FLOW: Array<{
  etapa: InterviewStage;
  expressao: AvatarExpression;
  pausa: number;
  followup: boolean;
  pegadinha: boolean;
  pergunta: (persona: PersonaId, vaga: string) => string;
  dica: string;
}> = [
  {
    etapa: 'star',
    expressao: 'pensativo',
    pausa: 1,
    followup: true,
    pegadinha: false,
    pergunta: (p) =>
      p === 'desafiador'
        ? 'Isso ainda ficou amplo. Me dá um exemplo concreto de desafio técnico que VOCÊ resolveu e qual foi a métrica de resultado.'
        : 'Interessante! Me conta de um desafio real que você enfrentou recentemente. Qual era a situação e o que VOCÊ fez especificamente?',
    dica: 'Use o método STAR completo: Situação, Tarefa, Ação individual e Resultado.',
  },
  {
    etapa: 'tecnica',
    expressao: 'neutro',
    pausa: 1,
    followup: false,
    pegadinha: false,
    pergunta: (_p, vaga) =>
      `Pensando nos requisitos de ${vaga}, qual decisão técnica ou de arquitetura você precisou tomar recentemente e que trade-offs avaliou?`,
    dica: 'Explique por que escolheu a solução X em vez da alternativa Y e cite o impacto prático.',
  },
  {
    etapa: 'situacional',
    expressao: 'serio',
    pausa: 2,
    followup: false,
    pegadinha: false,
    pergunta: () =>
      'Se você identificasse no meio de uma entrega que um requisito tem uma falha que vai gerar retrabalho, como você conduziria essa conversa com o time?',
    dica: 'Mostre comunicação transparente, dados concretos e proposta de solução.',
  },
  {
    etapa: 'pegadinha',
    expressao: 'cetico',
    pausa: 3,
    followup: false,
    pegadinha: true,
    pergunta: (p) =>
      p === 'provocador' || p === 'desafiador'
        ? 'Se eu ligasse para sua última liderança ou colega de projeto agora, qual ponto real ele diria que você ainda precisa melhorar?'
        : 'Me conta uma situação em que você recebeu um feedback difícil e o que mudou no seu processo depois disso?',
    dica: 'Evite clichês como "perfeccionismo". Cite uma melhoria real com plano de ação.',
  },
  {
    etapa: 'encerramento',
    expressao: 'sorriso',
    pausa: 1,
    followup: false,
    pegadinha: false,
    pergunta: () =>
      'Muito bom! Chegamos ao fim das minhas perguntas. O próximo passo seria a conversa técnica final com feedback em até 5 dias úteis. Você tem alguma pergunta para mim?',
    dica: 'Faça uma pergunta inteligente sobre os desafios do time ou métricas de sucesso da vaga.',
  },
];

export function submitDemoAnswer(
  interviewId: string,
  respostaUsuario: string,
  tempoRespostaSeg: number,
  dicaUsada: boolean,
): RespondTurnResponse | null {
  const state = readState();
  const idx = state.interviews.findIndex((item) => item.interview.id === interviewId);
  if (idx === -1) return null;

  const target = state.interviews[idx];
  const turns = [...target.turns];
  const lastTurn = turns[turns.length - 1];
  if (!lastTurn) return null;

  const answeredTurn: InterviewTurn = {
    ...lastTurn,
    resposta_usuario: respostaUsuario.trim(),
    tempo_resposta_seg: Math.max(0, Math.round(tempoRespostaSeg)),
    dica_usada: lastTurn.dica_usada || dicaUsada,
  };
  turns[turns.length - 1] = answeredTurn;

  const stepIndex = Math.min(turns.length - 1, DEMO_STAGE_FLOW.length - 1);
  const template = DEMO_STAGE_FLOW[stepIndex];
  const isFinal = turns.length >= DEMO_STAGE_FLOW.length + 1;

  let nextTurn: InterviewTurn | null = null;
  let nextStatus = target.interview.status;

  if (!isFinal) {
    nextTurn = {
      id: crypto.randomUUID(),
      interview_id: interviewId,
      ordem: lastTurn.ordem + 1,
      etapa: template.etapa,
      eh_followup: template.followup,
      eh_pegadinha: template.pegadinha,
      pergunta_ia: template.pergunta(
        target.interview.interviewer_id,
        target.interview.empresa_vaga,
      ),
      expressao_ia: template.expressao,
      resposta_usuario: null,
      tempo_resposta_seg: null,
      classificacao_lance: null,
      nota_lance: null,
      star_componentes: null,
      feedback_ia: null,
      resposta_ideal: null,
      dica_usada: false,
      dica_interna: template.dica,
      created_at: new Date().toISOString(),
    };
    turns.push(nextTurn);
  } else {
    nextStatus = 'avaliando';
  }

  const nextList = [...state.interviews];
  nextList[idx] = {
    ...target,
    interview: { ...target.interview, status: nextStatus },
    turns,
  };
  writeState({ ...state, interviews: nextList });

  return {
    answeredTurn,
    nextTurn,
    replyMeta: {
      pausa_antes_seg: template.pausa,
      encerrar_entrevista: isFinal,
      dica_interna: template.dica,
    },
    interviewStatus: nextStatus,
  };
}

export function getDemoQuickHint(
  personaId: PersonaId,
  perguntaAtual: string,
): QuickHintReply {
  const isTrap =
    /defeito|ligar|contratar|proativo|maquiar|feedback dif/i.test(perguntaAtual);
  return {
    intencao_recrutador: `O entrevistador (${personaId}) quer validar evidências reais e clareza de raciocínio.`,
    alerta_pegadinha: isTrap,
    estrutura_sugerida: [
      'Contextualize o cenário em até 20 segundos',
      'Destaque qual foi a SUA decisão ou ação específica',
      'Feche com o resultado mensurável ou aprendizado aplicado',
    ],
    gancho_do_curriculo:
      'Conecte com o projeto mais próximo da vaga que você incluiu no currículo.',
    evite: 'Evite respostas genéricas com adjetivos sem exemplos concretos.',
  };
}

function demoClassificationFromNote(nota: number): MoveClassification {
  if (nota >= 95) return 'brilhante';
  if (nota >= 82) return 'excelente';
  if (nota >= 65) return 'bom';
  if (nota >= 40) return 'imprecisao';
  return 'capivarada';
}

export function evaluateDemoInterview(
  interviewId: string,
  duracaoSeg: number,
): StoredInterviewRecord | null {
  const state = readState();
  const idx = state.interviews.findIndex((item) => item.interview.id === interviewId);
  if (idx === -1) return null;

  const target = state.interviews[idx];
  const answeredCount = target.turns.filter(
    (t) => typeof t.resposta_usuario === 'string' && t.resposta_usuario.trim().length > 0,
  ).length;
  if (answeredCount === 0) return null;

  const metrics: Record<MoveClassification, number> = {
    brilhante: 0,
    excelente: 0,
    bom: 0,
    imprecisao: 0,
    capivarada: 0,
  };

  let weightedSum = 0;
  let totalWeight = 0;

  const evaluatedTurns = target.turns.map((turn) => {
    const answer = turn.resposta_usuario?.trim() ?? '';
    if (!answer) return turn;

    const hasNumbers = /\d+|%|hora|dia|semana|m[eê]s|r\$/i.test(answer);
    const hasAction = /\b(eu|criei|implementei|resolvi|refatorei|migrei|liderei|estruturei)\b/i.test(
      answer,
    );
    const wordCount = answer.split(/\s+/).filter(Boolean).length;
    const isRedFlag = /odeio|chefe t[oó]xico|perfeccionismo|nunca errei/i.test(answer);

    let nota = 68;
    if (wordCount >= 35) nota += 12;
    else if (wordCount < 12) nota -= 20;
    if (hasAction) nota += 8;
    if (hasNumbers) nota += 9;
    if (isRedFlag) nota = 32;
    nota = Math.max(0, Math.min(100, nota));

    const classificacao = demoClassificationFromNote(nota);
    metrics[classificacao] += 1;

    const weight =
      turn.etapa === 'abertura' || turn.etapa === 'encerramento'
        ? 0.7
        : turn.etapa === 'trajetoria'
          ? 1.0
          : 1.2;
    weightedSum += nota * weight;
    totalWeight += weight;

    return {
      ...turn,
      classificacao_lance: classificacao,
      nota_lance: nota,
      star_componentes: {
        s: wordCount >= 12,
        t: wordCount >= 18,
        a: hasAction,
        r: hasNumbers,
      },
      feedback_ia: isRedFlag
        ? 'Evite clichês como "perfeccionismo" ou críticas pessoais. Foque em fatos objetivos e ações de melhoria.'
        : hasNumbers && hasAction
          ? 'Boa estrutura! Você deixou claro seu protagonismo individual e trouxe evidência concreta.'
          : 'Resposta coerente, mas pode evoluir ao quantificar o resultado final e destacar exatamente o que você executou.',
      resposta_ideal:
        'No projeto citado no meu currículo, eu identifiquei o gargalo principal, implementei a solução técnica passo a passo e alcancei [sua métrica real aqui].',
    };
  });

  const scorePrecisao =
    totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) / 100 : 0;

  const updatedInterview: InterviewDetail = {
    ...target.interview,
    status: 'concluida',
    score_precisao: scorePrecisao,
    resumo_geral: `Análise concluída no Modo Local com ${scorePrecisao}% de precisão para ${target.interview.empresa_vaga}.`,
    pontos_fortes: [
      'Participação ativa ao longo dos turnos com foco na vaga alvo.',
      'Estruturação inicial alinhada ao contexto do currículo.',
    ],
    pontos_melhoria: [
      'Reforçar o R (Resultado) com métricas concretas em respostas STAR.',
      'Conectar cada decisão técnica aos trade-offs da arquitetura.',
    ],
    metricas_lances: metrics,
    duracao_seg: Math.max(target.interview.duracao_seg, Math.round(duracaoSeg)),
    finished_at: target.interview.finished_at ?? new Date().toISOString(),
  };

  const updatedRecord: StoredInterviewRecord = {
    ...target,
    interview: updatedInterview,
    turns: evaluatedTurns,
  };

  const nextList = [...state.interviews];
  nextList[idx] = updatedRecord;
  writeState({ ...state, interviews: nextList });
  return updatedRecord;
}
