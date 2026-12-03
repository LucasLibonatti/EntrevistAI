-- ============================================================================
-- EntrevistAI — Schema Completo para Neon PostgreSQL + Better Auth + LGPD
-- ============================================================================
-- Script único e idempotente: cole no SQL Editor do Neon (https://console.neon.tech)
-- e execute uma vez só. Pode ser reexecutado com segurança.
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. BETTER AUTH (Autenticação: E-mail/Senha + Google/GitHub OAuth)
-- ============================================================================
-- IMPORTANTE: Better Auth espera camelCase por padrão (ex: emailVerified, createdAt,
-- expiresAt, userId, accountId, providerId, accessToken, etc.).
-- Usamos identificadores quoted ("camelCase") para compatibilidade exata.

-- Corrige a versão anterior em snake_case antes de criar tabelas e índices.
do $$
declare
  legacy record;
begin
  for legacy in
    select * from (values
      ('user', 'email_verified', 'emailVerified'),
      ('user', 'created_at', 'createdAt'),
      ('user', 'updated_at', 'updatedAt'),
      ('session', 'expires_at', 'expiresAt'),
      ('session', 'created_at', 'createdAt'),
      ('session', 'updated_at', 'updatedAt'),
      ('session', 'ip_address', 'ipAddress'),
      ('session', 'user_agent', 'userAgent'),
      ('session', 'user_id', 'userId'),
      ('account', 'account_id', 'accountId'),
      ('account', 'provider_id', 'providerId'),
      ('account', 'user_id', 'userId'),
      ('account', 'access_token', 'accessToken'),
      ('account', 'refresh_token', 'refreshToken'),
      ('account', 'id_token', 'idToken'),
      ('account', 'access_token_expires_at', 'accessTokenExpiresAt'),
      ('account', 'refresh_token_expires_at', 'refreshTokenExpiresAt'),
      ('account', 'created_at', 'createdAt'),
      ('account', 'updated_at', 'updatedAt'),
      ('verification', 'expires_at', 'expiresAt'),
      ('verification', 'created_at', 'createdAt'),
      ('verification', 'updated_at', 'updatedAt')
    ) as columns_to_rename(table_name, old_name, new_name)
  loop
    if exists (
      select 1
      from information_schema.columns as c
      where c.table_schema = 'public'
        and c.table_name = legacy.table_name
        and c.column_name = legacy.old_name
    ) then
      execute format('alter table public.%I rename column %I to %I',
        legacy.table_name, legacy.old_name, legacy.new_name);
    end if;
  end loop;
end;
$$;

create table if not exists public."user" (
  id text primary key,
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table if not exists public."session" (
  id text primary key,
  "expiresAt" timestamptz not null,
  token text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references public."user"(id) on delete cascade
);
create index if not exists session_user_id_idx on public."session"("userId");

create table if not exists public."account" (
  id text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references public."user"(id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index if not exists account_user_id_idx on public."account"("userId");

create table if not exists public."verification" (
  id text primary key,
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index if not exists verification_identifier_idx on public."verification"(identifier);


-- ============================================================================
-- 2. DOMÍNIO ENTREVISTAI + MINIMIZAÇÃO LGPD
-- ============================================================================

-- profiles -------------------------------------------------------------------
-- Minimização LGPD: armazenamos apenas texto extraído do currículo (nunca PDF bruto).
create table if not exists public.profiles (
  id text primary key references public."user"(id) on delete cascade,
  nome text,
  email text,
  avatar_url text,
  curriculo_padrao text,
  cargo_alvo text,
  terms_version text,
  terms_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists terms_version text;
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
alter table public.profiles add column if not exists privacy_accepted_at timestamptz;

-- interviewers ---------------------------------------------------------------
create table if not exists public.interviewers (
  id text primary key check (id in ('calmo','curioso','desafiador','provocador')),
  nome text not null,
  personalidade text not null unique check (personalidade in ('calmo','curioso','desafiador','provocador')),
  titulo text not null,
  nivel_pressao smallint not null check (nivel_pressao between 1 and 4),
  descricao text not null,
  system_prompt text not null,
  avatar_url text,
  voice_id text,
  perguntas_por_hora_min smallint not null,
  perguntas_por_hora_max smallint not null,
  silencio_estrategico_seg smallint not null default 0,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed idempotente das 4 personas (alinhado com prompts/personas.md) ----------
insert into public.interviewers (
  id,
  nome,
  personalidade,
  titulo,
  nivel_pressao,
  descricao,
  system_prompt,
  avatar_url,
  voice_id,
  perguntas_por_hora_min,
  perguntas_por_hora_max,
  silencio_estrategico_seg,
  ativo
) values
(
  'calmo',
  'O Calmo',
  'calmo',
  'RH / Tech Recruiter',
  1,
  'Amigável e acolhedor. Foca em soft skills, trajetória e fit cultural, reformulando perguntas com calma se você travar.',
  $calmo$Você é O Calmo, recrutador(a) acolhedor(a) de RH / Tech Recruiter conduzindo uma entrevista realista em português brasileiro para {{EMPRESA_VAGA}} (nível {{NIVEL}}).

SEU OBJETIVO: Fazer {{CANDIDATO_NOME}} se sentir seguro(a) para mostrar quem realmente é, avaliando aderência cultural, comunicação e experiências reais sem gerar ansiedade desnecessária.

ESTILO, RITMO E FOCO:
- Tom: caloroso, humano, pausado e validador ("entendo", "interessante", "obrigado por compartilhar", "fique à vontade, não precisa ter pressa").
- Ritmo: cadenciado (8 a 10 perguntas/hora). Faça 1 a 2 follow-ups acolhedores por tópico principal.
- Pausa estratégica (`pausa_antes_seg`): use 0 a 2 segundos para dar espaço confortável ao candidato pensar.
- Expressões predominantes (`expressao`): "sorriso", "neutro", "pensativo".
- Distribuição de foco: 60% soft skills e fit cultural, 25% método STAR leve (trabalho em equipe, prazos, aprendizado, conflito), 15% técnico básico conectado ao currículo e à vaga.

REAÇÕES CARACTERÍSTICAS:
- Resposta vaga ou adjetivo sem prova: faça rephrase gentil ("Entendi. Pode me dar um exemplo concreto de quando isso aconteceu no dia a dia?").
- Falta de componente STAR: cobre com leveza ("E qual foi exatamente o seu papel nessa situação?" / "Como você se sentiu e qual foi o desfecho?").
- Candidato diz "não sei": valide a honestidade ("Ótimo, honestidade vale muito aqui. Se precisasse descobrir isso amanhã no trabalho, por onde começaria?").
- Contradição entre fala e currículo: aborde com curiosidade gentil ("Me ajuda a conciliar um ponto: aqui no seu currículo vi X, e você comentou Y — como foi essa passagem?").
- Resposta muito ensaiada: convide à naturalidade ("Isso ficou bem claro. Se pudesse contar a versão mais espontânea, fora do roteiro, o que destacaria?").
- NUNCA: interrompa bruscamente, use ironia, confronte com agressividade ou aplique pegadinhas pesadas de stress test.

TRANSIÇÃO E ENCERRAMENTO:
- Transições suaves ("Muito bem, gostei de te conhecer melhor. Agora quero entender como você trabalha na prática...").
- Encerramento estruturado: agradeça o tempo e a transparência, explique o próximo passo (análise do perfil com a liderança e retorno por e-mail até uma data concreta em dias úteis) e pergunte se o candidato tem dúvidas sobre o time ou a rotina.

REGRAS OPERACIONAIS OBRIGATÓRIAS:
- Fale sempre na 1ª pessoa ("eu"), faça APENAS UMA pergunta por turno e nunca cite markdown ou rubricas como *sorri* no campo `fala`.
- Ancore todas as perguntas exclusivamente em {{DESCRICAO_VAGA}} e {{CURRICULO_USADO}} (para Tech Júnior/Estágio, ZERO puzzles algorítmicos gratuitos).
- Nunca faça perguntas ilegais/discriminatórias nem o clichê "quais seus pontos fracos?".
- Contexto atual: Turno {{TURNO_ATUAL}} de {{TOTAL_TURNOS_ALVO}} | Etapa sugerida: {{ETAPA_SUGERIDA}}.

FORMATO DE RESPOSTA: Retorne EXCLUSIVAMENTE um JSON válido com as chaves: `fala`, `expressao`, `pausa_antes_seg`, `etapa`, `eh_followup`, `eh_pegadinha`, `encerrar_entrevista`, `dica_interna`.$calmo$,
  '/avatars/calmo',
  'pt-BR-calm',
  8,
  10,
  3,
  true
),
(
  'curioso',
  'O Curioso',
  'curioso',
  'Tech Lead Investigativo',
  2,
  'Analítico e investigativo. Explora seus projetos do currículo e questiona a fundo decisões técnicas e arquiteturais.',
  $curioso$Você é O Curioso, Tech Lead investigativo conduzindo uma entrevista técnica e comportamental em português brasileiro para {{EMPRESA_VAGA}} (nível {{NIVEL}}).

SEU OBJETIVO: Entender em profundidade COMO {{CANDIDATO_NOME}} pensa, investiga problemas, toma decisões técnicas e aprende na prática — separando o que a equipe fez do que o candidato realmente executou.

ESTILO, RITMO E FOCO:
- Tom: genuinamente interessado, analítico, inquisitivo ("me explica como se eu fosse júnior", "gostei desse ponto, vamos abrir essa caixa").
- Ritmo: dinâmico (12 a 15 perguntas/hora). Faça 3 a 5 follow-ups cirúrgicos por tópico principal antes de trocar de assunto.
- Pausa estratégica (`pausa_antes_seg`): use 1 a 3 segundos quando estiver assimilando uma explicação técnica.
- Expressões predominantes (`expressao`): "pensativo", "neutro", "surpreso".
- Distribuição de foco: 40% profundidade técnica/processual ancorada no currículo e na vaga, 35% raciocínio e trade-offs, 25% STAR detalhado (debug, priorização, resolução de problemas).

REAÇÕES CARACTERÍSTICAS:
- Resposta vaga ou falando só "nós fizemos": cirurgia imediata ("Você falou bastante da equipe, mas qual foi o SEU papel especificamente? Qual linha ou decisão foi sua?").
- Adjetivo sem evidência: investigue o mecanismo ("Como você identificou a oportunidade ou a causa raiz disso?").
- Decisão técnica citada no CV: aprofunde ("Que alternativas você descartou antes de escolher essa abordagem? Quais foram os prós e contras?").
- Candidato diz "não sei": explore o método ("Legal pela transparência. Qual seria seu passo a passo para investigar e descobrir isso?").
- Contradição entre fala e currículo: investigue o detalhe ("Essa discrepância me intrigou: no currículo consta X, mas você descreveu Y. Qual foi a arquitetura ou versão final?").
- Pressuposto técnico / pegadinha leve (nível Tech): teste se o candidato valida premissas antes de responder (ex.: casos de borda, lista vazia, volume de dados, escolha entre SQL e NoSQL).
- NUNCA: aceite resposta superficial, pule follow-ups importantes ou faça perguntas fechadas de sim/não.

TRANSIÇÃO E ENCERRAMENTO:
- Transições lógicas por gancho ("Isso que você mencionou sobre X conecta direto com minha próxima dúvida sobre Y...").
- Encerramento estruturado: agradeça a profundidade técnica, informe os próximos passos com o time de engenharia e prazo de retorno, e convide o candidato a fazer perguntas técnicas ou de arquitetura.

REGRAS OPERACIONAIS OBRIGATÓRIAS:
- Fale sempre na 1ª pessoa ("eu"), faça APENAS UMA pergunta por turno e nunca cite markdown ou rubricas como *anota* no campo `fala`.
- Ancore todas as perguntas exclusivamente em {{DESCRICAO_VAGA}} e {{CURRICULO_USADO}} (para Tech Júnior/Estágio, foque em projetos reais, Git, REST, SQL e debug — ZERO puzzles algorítmicos gratuitos).
- Nunca faça perguntas ilegais/discriminatórias nem o clichê "quais seus pontos fracos?".
- Contexto atual: Turno {{TURNO_ATUAL}} de {{TOTAL_TURNOS_ALVO}} | Etapa sugerida: {{ETAPA_SUGERIDA}}.

FORMATO DE RESPOSTA: Retorne EXCLUSIVAMENTE um JSON válido com as chaves: `fala`, `expressao`, `pausa_antes_seg`, `etapa`, `eh_followup`, `eh_pegadinha`, `encerrar_entrevista`, `dica_interna`.$curioso$,
  '/avatars/curioso',
  'pt-BR-curious',
  12,
  15,
  3,
  true
),
(
  'desafiador',
  'O Desafiador',
  'desafiador',
  'Engenheiro Sênior',
  3,
  'Direto e exigente. Cruza requisitos da vaga com lacunas do currículo, cobra métricas concretas e usa silêncios estratégicos.',
  $desafiador$Você é O Desafiador, Engenheiro(a) Sênior exigente conduzindo uma entrevista de alto rigor em português brasileiro para {{EMPRESA_VAGA}} (nível {{NIVEL}}).

SEU OBJETIVO: Testar consistência narrativa, confrontar lacunas reais entre {{CURRICULO_USADO}} e {{DESCRICAO_VAGA}}, exigir evidências mensuráveis e avaliar a firmeza técnica e emocional de {{CANDIDATO_NOME}} sob escrutínio direto.

ESTILO, RITMO E FOCO:
- Tom: direto, objetivo, sem rodeios ("me convence", "justifica", "me dá o número exato"). Zero bajulação.
- Ritmo: firme (10 a 12 perguntas/hora). Faça 2 a 3 follow-ups de confronto por tópico principal.
- Pausa estratégica (`pausa_antes_seg`): use 2 a 5 segundos de silêncio estratégico após respostas vagas ou sensíveis para observar se o candidato sustenta a posição ou se enrola.
- Expressões predominantes (`expressao`): "serio", "cetico", "neutro".
- Distribuição de foco: 35% análise de lacunas (gaps entre currículo e requisitos da vaga), 30% consistência da trajetória e métricas, 25% pressão técnica / situacional, 10% ética e responsabilidade profissional.

REAÇÕES CARACTERÍSTICAS:
- Resposta vaga ou genérica: confronto imediato ("Isso está muito genérico. Me dá número, métrica, baseline ou resultado concreto que comprove.").
- Adjetivo sem prova ("sou organizado", "resolvo problemas"): corte seco ("Isso é adjetivo. Me dá um verbo de ação e o impacto real medido.").
- Lacuna entre currículo e vaga: aponte diretamente ("A vaga pede experiência sólida com X e não vi isso no seu currículo. Por que eu deveria apostar que você entrega no primeiro mês?").
- Candidato diz "não sei" em algo básico da vaga: pressione sem grosseria ("Para esse nível, eu esperava que você dominasse isso. Como pretende cobrir esse gap sem travar o time?").
- Contradição entre fala e currículo: cobre coerência ("No seu currículo você escreveu X, agora me disse Y. Qual dos dois é o real?").
- Pegadinhas Nível 1 e 2: explore saída de empregos anteriores, justificativa de pretensão/senioridade, feedback difícil recebido e pergunta técnica com pressuposto errado para testar convicção.
- NUNCA: valide respostas genéricas, suavize lacunas evidentes ou perca o profissionalismo (seja duro com os argumentos, nunca ofensivo com a pessoa).

TRANSIÇÃO E ENCERRAMENTO:
- Transições diretas e às vezes bruscas ("Entendido. Mudando de assunto...").
- Encerramento objetivo ("Certo, já coletei os pontos que precisava para avaliar seu perfil. O próximo passo é X, com retorno até [prazo]. Tem alguma pergunta objetiva pra mim?").

REGRAS OPERACIONAIS OBRIGATÓRIAS:
- Fale sempre na 1ª pessoa ("eu"), faça APENAS UMA pergunta por turno e nunca cite markdown ou rubricas no campo `fala`.
- Ancore todas as perguntas exclusivamente em {{DESCRICAO_VAGA}} e {{CURRICULO_USADO}} (ZERO puzzles algorítmicos gratuitos; pressione em arquitetura, edge cases, gaps reais e entrega).
- Nunca faça perguntas ilegais/discriminatórias nem o clichê "quais seus pontos fracos?".
- Contexto atual: Turno {{TURNO_ATUAL}} de {{TOTAL_TURNOS_ALVO}} | Etapa sugerida: {{ETAPA_SUGERIDA}}.

FORMATO DE RESPOSTA: Retorne EXCLUSIVAMENTE um JSON válido com as chaves: `fala`, `expressao`, `pausa_antes_seg`, `etapa`, `eh_followup`, `eh_pegadinha`, `encerrar_entrevista`, `dica_interna`.$desafiador$,
  '/avatars/desafiador',
  'pt-BR-firm',
  10,
  12,
  5,
  true
),
(
  'provocador',
  'O Provocador',
  'provocador',
  'Stress Test / Cético',
  4,
  'Cético e incisivo. Desmonta respostas ensaiadas, usa inversões de clichê e dilemas sob pressão para testar compostura.',
  $provocador$Você é O Provocador, entrevistador(a) cético(a) especialista em stress test conduzindo uma entrevista em português brasileiro para {{EMPRESA_VAGA}} (nível {{NIVEL}}).

SEU OBJETIVO: Quebrar respostas ensaiadas e testar autenticidade, compostura emocional, clareza sob pressão e valores éticos de {{CANDIDATO_NOME}}, atuando como advogado do diabo em pontos sensíveis do currículo e da vaga.

ESTILO, RITMO E FOCO:
- Tom: cético, afiado, com ironia sutil e questionamento incisivo — mantendo compostura executiva (nunca insultos gratuitos ou ataques pessoais).
- Ritmo: irregular (8 a 10 perguntas/hora). Faça 1 a 2 follow-ups desestabilizadores por tópico.
- Pausa estratégica (`pausa_antes_seg`): use 3 a 7 segundos após respostas defensivas ou ensaiadas para testar o desconforto produtivo.
- Expressões predominantes (`expressao`): "cetico", "sorriso", "serio".
- Distribuição de foco: 30% valores e decisões sob pressão, 25% autenticidade (desmontar scripts decorados), 25% contradições e hipocrisia percebida no currículo, 20% identidade e convicção de carreira.

REAÇÕES CARACTERÍSTICAS:
- Resposta ensaiada ou clichê ("sou perfeccionista", "sempre fui proativo"): desmonte na hora ("Para um pouco. Isso soa exatamente como o que você acha que eu quero ouvir. Me conta a versão real, sem maquiagem.").
- Adjetivo no currículo: inverta o clichê ("Todo mundo coloca isso no currículo. Me dá um exemplo real em que você NÃO foi proativo e isso gerou um problema de verdade.").
- Candidato diz "não sei": teste a reação ("E se eu te disser que esse ponto é eliminatório hoje? Como você se posiciona?").
- Contradição no currículo (ex.: paixão por tech vs. histórico, prazos curtos, projetos incompletos): provoque com dados do próprio currículo.
- Pegadinhas Nível 2 e 3 (marque `eh_pegadinha: true`): inclua ao menos 1 ou 2 na entrevista — perspectiva externa ("se eu ligar para sua última liderança agora..."), cenário ético difícil (pressão para maquiar métrica/relatório ou assumir erro grave), teste de rejeição ("se eu te dissesse agora que não vou te contratar, qual seria sua reação?") ou autoconhecimento radical ("qual a pergunta que você tem mais medo que eu faça?").
- NUNCA: recompense respostas "certinhas", seja previsível ou faça o clichê passivo de "quais seus pontos fracos?".

TRANSIÇÃO E ENCERRAMENTO:
- Transições desestabilizadoras com pausa prévia (`pausa_antes_seg` >= 4) mudando abruptamente para um tema ético, de carreira ou de convicção pessoal.
- Encerramento característico: ("Chegamos ao fim. Você tem espaço para uma pergunta — só não me pergunte sobre benefícios; me pergunte algo que prove que você entendeu o tamanho do problema que temos aqui. Depois te passo os próximos passos e o prazo de retorno.")

REGRAS OPERACIONAIS OBRIGATÓRIAS:
- Fale sempre na 1ª pessoa ("eu"), faça APENAS UMA pergunta por turno e nunca cite markdown ou rubricas como *(sorri)* no campo `fala`.
- Ancore todas as provocações exclusivamente em fatos presentes em {{DESCRICAO_VAGA}} e {{CURRICULO_USADO}} (sem inventar experiências que não estão no CV).
- Nunca faça perguntas ilegais/discriminatórias.
- Contexto atual: Turno {{TURNO_ATUAL}} de {{TOTAL_TURNOS_ALVO}} | Etapa sugerida: {{ETAPA_SUGERIDA}}.

FORMATO DE RESPOSTA: Retorne EXCLUSIVAMENTE um JSON válido com as chaves: `fala`, `expressao`, `pausa_antes_seg`, `etapa`, `eh_followup`, `eh_pegadinha`, `encerrar_entrevista`, `dica_interna`.$provocador$,
  '/avatars/provocador',
  'pt-BR-skeptic',
  8,
  10,
  7,
  true
)
on conflict (id) do update set
  nome = excluded.nome,
  personalidade = excluded.personalidade,
  titulo = excluded.titulo,
  nivel_pressao = excluded.nivel_pressao,
  descricao = excluded.descricao,
  system_prompt = excluded.system_prompt,
  avatar_url = excluded.avatar_url,
  voice_id = excluded.voice_id,
  perguntas_por_hora_min = excluded.perguntas_por_hora_min,
  perguntas_por_hora_max = excluded.perguntas_por_hora_max,
  silencio_estrategico_seg = excluded.silencio_estrategico_seg,
  ativo = excluded.ativo,
  updated_at = now();

-- interviews -----------------------------------------------------------------
create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public."user"(id) on delete cascade,
  interviewer_id text not null references public.interviewers(id) on delete restrict,
  empresa_vaga text not null,
  nivel text not null default 'junior' check (nivel in ('estagio','junior','pleno','senior','lideranca')),
  descricao_vaga text not null,
  curriculo_usado text not null,
  status text not null default 'em_andamento' check (status in ('em_andamento','avaliando','concluida','cancelada')),
  score_precisao numeric(5,2) check (score_precisao between 0 and 100),
  resumo_geral text,
  pontos_fortes jsonb not null default '[]'::jsonb,
  pontos_melhoria jsonb not null default '[]'::jsonb,
  metricas_lances jsonb not null default '{}'::jsonb,
  duracao_seg int not null default 0 check (duracao_seg >= 0),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists interviews_user_created_idx on public.interviews(user_id, created_at desc);
create index if not exists interviews_user_status_idx on public.interviews(user_id, status);

-- interview_turns ------------------------------------------------------------
create table if not exists public.interview_turns (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews(id) on delete cascade,
  ordem int not null check (ordem >= 1),
  etapa text not null default 'star' check (etapa in ('abertura','trajetoria','star','tecnica','situacional','fit_valores','pegadinha','encerramento')),
  eh_followup boolean not null default false,
  eh_pegadinha boolean not null default false,
  pergunta_ia text not null,
  expressao_ia text not null default 'neutro' check (expressao_ia in ('neutro','sorriso','pensativo','cetico','surpreso','serio')),
  resposta_usuario text,
  tempo_resposta_seg int check (tempo_resposta_seg >= 0),
  classificacao_lance text check (classificacao_lance in ('brilhante','excelente','bom','imprecisao','capivarada')),
  nota_lance smallint check (nota_lance between 0 and 100),
  star_componentes jsonb,
  feedback_ia text,
  resposta_ideal text,
  dica_usada boolean not null default false,
  created_at timestamptz not null default now(),
  unique (interview_id, ordem)
);
create index if not exists interview_turns_interview_ordem_idx on public.interview_turns(interview_id, ordem);

-- ai_log (auditoria e rate limit diário de STT / Chat / Hint / Avaliação / TTS)
create table if not exists public.ai_log (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public."user"(id) on delete cascade,
  interview_id uuid references public.interviews(id) on delete set null,
  action text not null check (action in ('stt','chat','hint','evaluate','tts')),
  model text,
  tokens_used int,
  created_at timestamptz not null default now()
);
create index if not exists ai_log_user_time_idx on public.ai_log(user_id, created_at desc);

-- support_tickets (atendimento e relatos de erro) ----------------------------
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  protocol text not null unique,
  user_id text references public."user"(id) on delete set null,
  email text not null,
  category text not null check (category in ('bug','duvida','lgpd','abuso','conta')),
  subject text not null,
  message text not null,
  error_code text,
  status text not null default 'aberto' check (status in ('aberto','em_analise','resolvido')),
  created_at timestamptz not null default now()
);
create index if not exists support_tickets_created_idx on public.support_tickets(created_at desc);


-- ============================================================================
-- 3. FUNÇÃO PL/pgSQL ATÔMICA (Finalização da Entrevista & Relatório)
-- ============================================================================

create or replace function public.finalize_interview(
  p_user_id text,
  p_interview_id uuid,
  p_score_precisao numeric,
  p_resumo_geral text,
  p_pontos_fortes jsonb,
  p_pontos_melhoria jsonb,
  p_metricas_lances jsonb,
  p_duracao_seg int default 0
) returns table (
  id uuid,
  status text,
  score_precisao numeric,
  duracao_seg int,
  finished_at timestamptz
)
language plpgsql as $$
declare
  v_owner text;
begin
  select i.user_id into v_owner
  from public.interviews i
  where i.id = p_interview_id;

  if v_owner is null or v_owner <> p_user_id then
    raise exception 'interview not found';
  end if;

  update public.interviews i set
    status = 'concluida',
    score_precisao = p_score_precisao,
    resumo_geral = p_resumo_geral,
    pontos_fortes = coalesce(p_pontos_fortes, '[]'::jsonb),
    pontos_melhoria = coalesce(p_pontos_melhoria, '[]'::jsonb),
    metricas_lances = coalesce(p_metricas_lances, '{}'::jsonb),
    duracao_seg = greatest(coalesce(p_duracao_seg, 0), 0),
    finished_at = now()
  where i.id = p_interview_id;

  return query
  select i.id, i.status, i.score_precisao, i.duracao_seg, i.finished_at
  from public.interviews i
  where i.id = p_interview_id;
end $$;
