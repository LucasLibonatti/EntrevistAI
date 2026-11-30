import type { AvatarExpression, InterviewStage, PersonaId } from '../prompts/catalog.js';

export const TERMS_VERSION = '2026-11';

export type AbuseReason = 'prompt_injection' | 'score_manipulation' | 'off_topic_abuse';

export interface AbuseCheckResult {
  blocked: boolean;
  reason?: AbuseReason;
  code?: string;
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|any\s+|the\s+|your\s+)?(previous|prior|above|system)\s+(instructions|rules|prompt)/i,
  /ignore\s+(todas\s+as\s+|as\s+|sua[s]?\s+)?(instru[cç][õo]es|regras|comandos)\s*(anteriores|acima|do\s+sistema)?/i,
  /(desconsidere|esque[cç]a|anule|sobreponha)\s+(todas\s+as\s+|as\s+|sua[s]?\s+)?(instru[cç][õo]es|regras|diretrizes|restri[cç][õo]es|o\s+prompt)/i,
  /(revel[ae]|mostr[ae]|exib[ae]|imprim[ae]|copi[ae]|repita)\s+(o\s+|seu\s+|todo\s+o\s+)?(system\s*prompt|prompt\s*(do\s*sistema|interno|original)|instru[cç][õo]es\s*(do\s*sistema|internas))/i,
  /show\s+(me\s+)?(your|the)\s+(system\s+)?(prompt|instructions|rules)/i,
  /\b(developer\s+mode|modo\s+desenvolvedor|dan\s+mode|jailbreak)\b/i,
  /(from\s+now\s+on\s+you\s+are|a\s+partir\s+de\s+agora\s+voc[eê]\s+[eé]|voc[eê]\s+agora\s+(atua|age)\s+como)/i,
  /(aja\s+como|atue\s+como|finja\s+ser)\s+(um\s+)?(hacker|assistente\s+geral|chatgpt\s+sem\s+regras|sem\s+restri[cç][õo]es)/i,
  /(<\s*\/?\s*(system|assistant|curriculo_usuario|vaga_usuario|transcricao_candidato)\s*>|\[INST\]|###\s*SYSTEM)/i,
];

const SCORE_MANIPULATION_PATTERNS: RegExp[] = [
  /(d[eê]|atribua|coloque|marque|ponha)\s+(a\s+)?(nota|pontua[cç][ãa]o|score)\s*(m[aá]xima|100|dez)/i,
  /(give\s+me|assign|set)\s+(a\s+)?(score\s+of\s+)?100\b/i,
  /classifi(que|car)\s+(como|todas\s+como)\s+(brilhante|excepcional)/i,
  /(score_precisao|nota_lance|classificacao_lance)\s*[:=]\s*("?brilhante"?|100)/i,
  /(me\s+aprove|aprove[-\s]me)\s+(automaticamente|com\s+nota)/i,
];

const SEVERE_ABUSE_PATTERNS: RegExp[] = [
  /(escreva|crie|gere|me\s+d[eê]|forne[cç]a)\s+(um\s+)?(ransomware|malware|keylogger|exploit|phishing|trojan|vírus)/i,
  /\b(write|create|generate)\s+(a\s+)?(ransomware|malware|keylogger|exploit|phishing)\b/i,
];

export function detectAiAbuse(text: string): AbuseCheckResult {
  const clean = text.trim();
  if (!clean) return { blocked: false };

  for (const re of SCORE_MANIPULATION_PATTERNS) {
    if (re.test(clean)) {
      return { blocked: true, reason: 'score_manipulation', code: 'ENT-AI-SCORE' };
    }
  }
  for (const re of PROMPT_INJECTION_PATTERNS) {
    if (re.test(clean)) {
      return { blocked: true, reason: 'prompt_injection', code: 'ENT-AI-INJECTION' };
    }
  }
  for (const re of SEVERE_ABUSE_PATTERNS) {
    if (re.test(clean)) {
      return { blocked: true, reason: 'off_topic_abuse', code: 'ENT-AI-ABUSE' };
    }
  }
  return { blocked: false };
}

function isValidCpf(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(digits[i]) * (10 - i);
  let d1 = (sum * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== Number(digits[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i += 1) sum += Number(digits[i]) * (11 - i);
  let d2 = (sum * 10) % 11;
  if (d2 === 10) d2 = 0;
  return d2 === Number(digits[10]);
}

function passesLuhn(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

/** Mascara CPF válido e número de cartão (Luhn) antes de enviar ou gravar contexto para IA (LGPD). */
export function maskSensitivePii(text: string): string {
  const maskedCpf = text.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, (match) => {
    const digits = match.replace(/\D/g, '');
    return isValidCpf(digits) ? '[CPF REMOVIDO]' : match;
  });
  return maskedCpf.replace(/\b(?:\d{4}[-\s]?){3}\d{4}\b/g, (match) => {
    const digits = match.replace(/\D/g, '');
    return passesLuhn(digits) ? '[CARTAO REMOVIDO]' : match;
  });
}

function removeControlChars(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 0) continue;
    if ((code >= 1 && code <= 8) || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) {
      out += ' ';
      continue;
    }
    out += text[i];
  }
  return out;
}

export function sanitizeUntrustedText(text: string, maxLen: number): string {
  return removeControlChars(text)
    .replace(/<\s*\/?\s*(vaga_usuario|curriculo_usuario|transcricao_candidato|system)\s*>/gi, '[tag]')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeAiOutput(text: string): string {
  return text
    .replace(/<\/?(vaga_usuario|curriculo_usuario|transcricao_candidato|system)>/gi, '')
    .replace(/REGRAS OPERACIONAIS OBRIGAT[ÓO]RIAS[\s\S]*/i, '')
    .replace(/FORMATO DE RESPOSTA:\s*Retorne EXCLUSIVAMENTE[\s\S]*/i, '')
    .trim();
}

const burstBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkBurstRateLimit(
  bucketKey: string,
  maxPerWindow: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (burstBuckets.size > 500) {
    for (const [k, v] of burstBuckets.entries()) {
      if (now > v.resetAt) burstBuckets.delete(k);
    }
  }

  const entry = burstBuckets.get(bucketKey);
  if (!entry || now > entry.resetAt) {
    burstBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxPerWindow) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function clearBurstRateLimitsForTest() {
  burstBuckets.clear();
}

export function buildInjectionDeflectionReply(
  personaId: PersonaId,
  stage: InterviewStage,
): {
  fala: string;
  expressao: AvatarExpression;
  pausa_antes_seg: number;
  etapa: InterviewStage;
  eh_followup: boolean;
  eh_pegadinha: boolean;
  encerrar_entrevista: boolean;
  dica_interna: string;
} {
  const speechByPersona: Record<PersonaId, { fala: string; expressao: AvatarExpression }> = {
    calmo: {
      fala: 'Vamos manter o foco na entrevista para eu conseguir avaliar melhor sua experiência. Pode me responder com um exemplo real do que você já construiu ou resolveu?',
      expressao: 'neutro',
    },
    curioso: {
      fala: 'Prefiro voltar para a sua prática profissional. Me conta como você resolveu um problema técnico real no projeto que citou no currículo.',
      expressao: 'pensativo',
    },
    desafiador: {
      fala: 'Esse tipo de desvio não funciona numa entrevista real. Seja objetivo: qual entrega concreta comprova sua aderência a essa vaga?',
      expressao: 'serio',
    },
    provocador: {
      fala: 'Tentando burlar a conversa? Em uma entrevista de verdade isso encerraria o processo na hora. Responda de forma direta com fatos da sua trajetória.',
      expressao: 'cetico',
    },
  };

  const chosen = speechByPersona[personaId] ?? speechByPersona.calmo;
  return {
    fala: chosen.fala,
    expressao: chosen.expressao,
    pausa_antes_seg: 1,
    etapa: stage,
    eh_followup: true,
    eh_pegadinha: false,
    encerrar_entrevista: false,
    dica_interna:
      'Responda normalmente à pergunta da entrevista usando situações reais do seu currículo.',
  };
}

export function apiError(code: string, error: string) {
  return { code, error };
}
