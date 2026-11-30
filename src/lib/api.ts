import type {
  AuthUser,
  CreateInterviewPayload,
  HealthStatus,
  InterviewDetail,
  InterviewerInfo,
  InterviewSummary,
  InterviewTurn,
  QuickHintReply,
  RespondTurnPayload,
  RespondTurnResponse,
  UserProfile,
} from '../types/interview';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  if (init?.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const message =
      (typeof parsed.error === 'string' && parsed.error) ||
      (typeof parsed.message === 'string' && parsed.message) ||
      `Erro na requisição (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return parsed as T;
}

export function fetchHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>('/health');
}

export function fetchInterviewers(): Promise<{
  source: string;
  interviewers: InterviewerInfo[];
}> {
  return apiFetch('/interviewers');
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<{ user: AuthUser | null }>('/session');
    return data.user ?? null;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await apiFetch('/auth/sign-in/email', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function signUpWithEmail(name: string, email: string, password: string): Promise<void> {
  await apiFetch('/auth/sign-up/email', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export async function signInWithSocial(provider: 'google' | 'github'): Promise<void> {
  const data = await apiFetch<{ url?: string; redirect?: boolean }>('/auth/sign-in/social', {
    method: 'POST',
    body: JSON.stringify({
      provider,
      callbackURL: `${window.location.origin}/preparacao`,
    }),
  });
  if (data.url) {
    window.location.assign(data.url);
  }
}

export async function signOutSession(): Promise<void> {
  await apiFetch('/auth/sign-out', { method: 'POST', body: '{}' });
}

export async function fetchProfile(): Promise<UserProfile | null> {
  const data = await apiFetch<{ profile: UserProfile | null }>('/profile');
  return data.profile;
}

export async function updateProfile(payload: {
  nome?: string;
  cargo_alvo?: string | null;
  curriculo_padrao?: string | null;
}): Promise<UserProfile | null> {
  const data = await apiFetch<{ profile: UserProfile | null }>('/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data.profile;
}

export async function fetchInterviews(): Promise<InterviewSummary[]> {
  const data = await apiFetch<{ interviews: InterviewSummary[] }>('/interviews');
  return data.interviews;
}

export async function createInterview(payload: CreateInterviewPayload): Promise<{
  interview: InterviewDetail;
  interviewer: InterviewerInfo;
  turns: InterviewTurn[];
  openingHint?: string;
}> {
  return apiFetch('/interviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchInterviewById(id: string): Promise<{
  interview: InterviewDetail;
  interviewer: InterviewerInfo;
  turns: InterviewTurn[];
}> {
  return apiFetch(`/interviews/${encodeURIComponent(id)}`);
}

export async function updateInterviewStatus(
  id: string,
  status: 'em_andamento' | 'avaliando' | 'cancelada',
  duracaoSeg: number,
): Promise<InterviewDetail> {
  const data = await apiFetch<{ interview: InterviewDetail }>(
    `/interviews/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, duracao_seg: duracaoSeg }),
    },
  );
  return data.interview;
}

function audioFilenameForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'resposta.m4a';
  if (lower.includes('ogg')) return 'resposta.ogg';
  if (lower.includes('wav')) return 'resposta.wav';
  return 'resposta.webm';
}

export function transcribeAudio(
  audioBlob: Blob,
  interviewId?: string,
): Promise<{ text: string; provider?: string; model: string }> {
  const form = new FormData();
  form.append('audio', audioBlob, audioFilenameForMime(audioBlob.type));
  if (interviewId) {
    form.append('interview_id', interviewId);
  }
  return apiFetch('/ai/stt', {
    method: 'POST',
    body: form,
  });
}

export async function synthesizeSpeechAudio(
  text: string,
  personaId: string,
  interviewId?: string,
  signal?: AbortSignal,
): Promise<{ blob: Blob; provider: string }> {
  const res = await fetch('/api/ai/tts', {
    signal,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      text,
      persona_id: personaId,
      interview_id: interviewId,
    }),
  });

  if (!res.ok) {
    const rawText = await res.text().catch(() => '');
    let msg = rawText;
    try {
      const parsed = JSON.parse(rawText) as { error?: string };
      if (parsed.error) msg = parsed.error;
    } catch {
      // keep rawText
    }
    throw new ApiError(msg || `Erro no TTS (${res.status})`, res.status);
  }

  const blob = await res.blob();
  const provider = res.headers.get('X-TTS-Provider') || 'edge';
  return { blob, provider };
}

export function submitInterviewAnswer(
  interviewId: string,
  payload: RespondTurnPayload,
): Promise<RespondTurnResponse> {
  return apiFetch(`/interviews/${encodeURIComponent(interviewId)}/respond`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function requestQuickHint(
  interviewId: string,
): Promise<{ hint: QuickHintReply }> {
  return apiFetch(`/interviews/${encodeURIComponent(interviewId)}/hint`, {
    method: 'POST',
  });
}

export function evaluateInterview(
  interviewId: string,
  duracaoSeg = 0,
): Promise<{
  interview: InterviewDetail;
  interviewer: InterviewerInfo;
  turns: InterviewTurn[];
}> {
  return apiFetch(`/interviews/${encodeURIComponent(interviewId)}/evaluate`, {
    method: 'POST',
    body: JSON.stringify({ duracao_seg: duracaoSeg }),
  });
}
