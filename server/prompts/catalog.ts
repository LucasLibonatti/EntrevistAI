export type PersonaId = 'calmo' | 'curioso' | 'desafiador' | 'provocador';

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

export type SeniorityLevel = 'estagio' | 'junior' | 'pleno' | 'senior' | 'lideranca';

export interface PersonaPublicInfo {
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

export const PERSONAS_CATALOG: readonly PersonaPublicInfo[] = [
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

export const STAGE_WEIGHTS: Record<InterviewStage, number> = {
  abertura: 0.7,
  trajetoria: 1.0,
  star: 1.2,
  tecnica: 1.2,
  situacional: 1.2,
  fit_valores: 1.2,
  pegadinha: 1.2,
  encerramento: 0.7,
};

export interface TurnScoreInput {
  etapa: InterviewStage;
  nota_lance: number;
}

export function calculatePrecisionScore(turns: readonly TurnScoreInput[]): number {
  if (turns.length === 0) return 0;

  let weightedSum = 0;
  let totalWeight = 0;

  for (const turn of turns) {
    const weight = STAGE_WEIGHTS[turn.etapa] ?? 1.0;
    const clampedScore = Math.max(0, Math.min(100, turn.nota_lance));
    weightedSum += clampedScore * weight;
    totalWeight += weight;
  }

  if (totalWeight <= 0) return 0;
  const raw = weightedSum / totalWeight;
  return Math.round(Math.max(0, Math.min(100, raw)) * 100) / 100;
}

export type MoveMetrics = Record<MoveClassification, number>;

export function countMoveMetrics(
  classifications: readonly MoveClassification[],
): MoveMetrics {
  const metrics: MoveMetrics = {
    brilhante: 0,
    excelente: 0,
    bom: 0,
    imprecisao: 0,
    capivarada: 0,
  };

  for (const item of classifications) {
    metrics[item] += 1;
  }

  return metrics;
}
