export type PersonaId = 'calmo' | 'curioso' | 'desafiador' | 'provocador';

export type SeniorityLevel = 'estagio' | 'junior' | 'pleno' | 'senior' | 'lideranca';

export type InterviewStatus = 'em_andamento' | 'avaliando' | 'concluida' | 'cancelada';

export type InterviewStage =
  | 'abertura'
  | 'trajetoria'
  | 'star'
  | 'tecnica'
  | 'situacional'
  | 'fit_valores'
  | 'pegadinha'
  | 'encerramento';

export type AvatarExpression =
  | 'neutro'
  | 'sorriso'
  | 'pensativo'
  | 'cetico'
  | 'surpreso'
  | 'serio';

export type MoveClassification =
  | 'brilhante'
  | 'excelente'
  | 'bom'
  | 'imprecisao'
  | 'capivarada';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  emailVerified?: boolean;
}

export interface HealthStatus {
  ok: boolean;
  service: string;
  db: boolean;
  groq: boolean;
  emailVerification?: boolean;
  termsVersion?: string;
  voice?: {
    ttsDefault: string;
    ttsProviders: string[];
    sttProviders: string[];
  };
  authProviders: {
    google: boolean;
    github: boolean;
  };
}

export interface InterviewerInfo {
  id: PersonaId;
  nome: string;
  personalidade: PersonaId;
  titulo: string;
  nivel_pressao: 1 | 2 | 3 | 4;
  descricao: string;
  avatar_url: string;
  voice_id: string;
  perguntas_por_hora_min: number;
  perguntas_por_hora_max: number;
  silencio_estrategico_seg: number;
}

export interface UserProfile {
  id: string;
  nome: string | null;
  email: string | null;
  avatar_url: string | null;
  curriculo_padrao: string | null;
  cargo_alvo: string | null;
  terms_version?: string | null;
  terms_accepted_at?: string | null;
  privacy_accepted_at?: string | null;
}

export interface InterviewSummary {
  id: string;
  user_id: string;
  interviewer_id: PersonaId;
  empresa_vaga: string;
  nivel: SeniorityLevel;
  status: InterviewStatus;
  score_precisao: number | null;
  resumo_geral: string | null;
  duracao_seg: number;
  started_at: string;
  finished_at: string | null;
  created_at: string;
  interviewer_nome?: string;
  interviewer_titulo?: string;
  nivel_pressao?: number;
}

export interface InterviewDetail extends InterviewSummary {
  descricao_vaga: string;
  curriculo_usado: string;
  pontos_fortes: string[];
  pontos_melhoria: string[];
  metricas_lances: Partial<Record<MoveClassification, number>>;
}

export interface InterviewTurn {
  id: string;
  interview_id: string;
  ordem: number;
  etapa: InterviewStage;
  eh_followup: boolean;
  eh_pegadinha: boolean;
  pergunta_ia: string;
  expressao_ia: AvatarExpression;
  resposta_usuario: string | null;
  tempo_resposta_seg: number | null;
  classificacao_lance: MoveClassification | null;
  nota_lance: number | null;
  star_componentes: { s?: boolean; t?: boolean; a?: boolean; r?: boolean } | null;
  feedback_ia: string | null;
  resposta_ideal: string | null;
  dica_usada: boolean;
  dica_interna?: string;
  created_at: string;
}

export interface CreateInterviewPayload {
  interviewer_id: PersonaId;
  empresa_vaga: string;
  nivel: SeniorityLevel;
  descricao_vaga: string;
  curriculo_usado: string;
  salvar_curriculo_padrao: boolean;
}

export interface QuickHintReply {
  intencao_recrutador: string;
  alerta_pegadinha: boolean;
  estrutura_sugerida: string[];
  gancho_do_curriculo: string;
  evite: string;
}

export interface RespondTurnPayload {
  resposta_usuario: string;
  tempo_resposta_seg?: number;
  dica_usada?: boolean;
}

export interface RespondTurnResponse {
  answeredTurn: InterviewTurn;
  nextTurn: InterviewTurn | null;
  replyMeta: {
    pausa_antes_seg: number;
    encerrar_entrevista: boolean;
    dica_interna: string;
  };
  interviewStatus: InterviewStatus;
}
