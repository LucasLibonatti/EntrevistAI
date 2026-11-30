import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Plus,
  Printer,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { useToast } from '../context/toastContext';
import { evaluateInterview, fetchInterviewById } from '../lib/api';
import { cn } from '../lib/cn';
import { evaluateDemoInterview, getDemoInterview } from '../lib/demoStorage';
import type {
  InterviewDetail,
  InterviewerInfo,
  InterviewTurn,
  MoveClassification,
} from '../types/interview';

const MOVE_META: Record<
  MoveClassification,
  { symbol: string; label: string; badge: string }
> = {
  brilhante: {
    symbol: '!!',
    label: 'Brilhante',
    badge: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
  excelente: {
    symbol: '!',
    label: 'Excelente',
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  bom: {
    symbol: '✓',
    label: 'Bom',
    badge: 'border-lime-500/40 bg-lime-500/15 text-lime-300',
  },
  imprecisao: {
    symbol: '?!',
    label: 'Imprecisão',
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  capivarada: {
    symbol: '??',
    label: 'Capivarada',
    badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
};

const MOVE_ORDER: MoveClassification[] = [
  'brilhante',
  'excelente',
  'bom',
  'imprecisao',
  'capivarada',
];

function formatDuration(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading, demoMode } = useAuth();
  const toast = useToast();

  const [interview, setInterview] = useState<InterviewDetail | null>(null);
  const [interviewer, setInterviewer] = useState<InterviewerInfo | null>(null);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (!id) return;
    try {
      const data = demoMode
        ? getDemoInterview(id)
        : await fetchInterviewById(id);

      if (!data) {
        throw new Error('Entrevista não encontrada.');
      }

      setInterview(data.interview);
      setInterviewer(data.interviewer);
      setTurns(data.turns);
      setError(null);

      const hasAnswers = data.turns.some(
        (t) => typeof t.resposta_usuario === 'string' && t.resposta_usuario.trim().length > 0,
      );

      if (
        hasAnswers &&
        (data.interview.status !== 'concluida' || data.interview.score_precisao === null)
      ) {
        setEvaluating(true);
        const evaluated = demoMode
          ? evaluateDemoInterview(id, data.interview.duracao_seg)
          : await evaluateInterview(id, data.interview.duracao_seg);

        if (evaluated) {
          setInterview(evaluated.interview);
          setInterviewer(evaluated.interviewer);
          setTurns(evaluated.turns);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar relatório.');
    } finally {
      setEvaluating(false);
      setLoading(false);
    }
  }, [demoMode, id]);

  useEffect(() => {
    if (authLoading || !user || !id) return;
    const timer = window.setTimeout(() => {
      void loadReport();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, id, loadReport, user]);

  const handleGenerateManual = async () => {
    if (!interview) return;
    setEvaluating(true);
    setError(null);
    try {
      const evaluated = demoMode
        ? evaluateDemoInterview(interview.id, interview.duracao_seg)
        : await evaluateInterview(interview.id, interview.duracao_seg);
      if (!evaluated) {
        throw new Error('Responda pelo menos uma pergunta na sala antes de gerar a análise.');
      }
      setInterview(evaluated.interview);
      setInterviewer(evaluated.interviewer);
      setTurns(evaluated.turns);
      toast.success('Análise concluída!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao gerar relatório.';
      setError(msg);
      toast.error(msg);
    } finally {
      setEvaluating(false);
    }
  };

  if (!authLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  if (loading || evaluating) {
    return (
      <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
        <Navbar />
        <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-24 text-center space-y-4">
          <Loader2 size={28} className="animate-spin text-[#9ca3af]" />
          <h1 className="text-xl font-semibold">
            {evaluating ? 'Analisando suas respostas...' : 'Carregando relatório...'}
          </h1>
          <p className="text-sm text-[#9ca3af]">
            Revisando estrutura, aderência à vaga e preparando sugestões com base no seu currículo.
          </p>
        </div>
      </div>
    );
  }

  if (error || !interview || !interviewer) {
    return (
      <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-20 text-center space-y-4">
          <h1 className="text-xl font-semibold">Não foi possível gerar o relatório</h1>
          <p className="text-sm text-[#9ca3af]">{error ?? 'Entrevista indisponível.'}</p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => navigate('/historico')}
              className="rounded-lg border border-[#2b2f38] bg-[#16181c] px-4 py-2 text-xs font-medium text-[#e5e7eb] hover:bg-[#1c1f24] cursor-pointer"
            >
              Ir para histórico
            </button>
            {id && (
              <button
                type="button"
                onClick={() => navigate(`/entrevista/${id}`)}
                className="rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] hover:bg-white cursor-pointer"
              >
                Voltar para sala
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const score = Number(interview.score_precisao ?? 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;

  const evaluatedTurns = turns.filter(
    (t) => typeof t.resposta_usuario === 'string' && t.resposta_usuario.trim().length > 0,
  );

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-5 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            to="/historico"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] hover:text-[#f3f4f6]"
          >
            <ArrowLeft size={14} />
            Voltar para histórico
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2b2f38] bg-[#16181c] px-3.5 py-2 text-xs font-medium text-[#e5e7eb] hover:bg-[#1c1f24] cursor-pointer"
            >
              <Printer size={14} />
              Imprimir / PDF
            </button>
            <Link
              to="/lobby"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] hover:bg-white"
            >
              <Plus size={14} />
              Nova simulação
            </Link>
          </div>
        </div>

        {/* Hero do Relatório: Precisão + Resumo */}
        <section className="rounded-xl border border-[#262930] bg-[#16181c] p-6 sm:p-8 grid gap-6 md:grid-cols-[auto_1fr] items-center">
          <div className="relative mx-auto grid h-36 w-36 place-items-center">
            <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="#262930"
                strokeWidth="10"
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke={score >= 80 ? '#34d399' : score >= 60 ? '#fbbf24' : '#fb7185'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="absolute text-center">
              <span className="block font-mono text-2xl font-bold text-[#f3f4f6]">
                {score.toFixed(0)}%
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#9ca3af]">
                Precisão
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md border border-[#2b2f38] bg-[#1c1f24] px-2.5 py-0.5 font-medium text-[#e5e7eb]">
                {interviewer.nome}
              </span>
              <span className="rounded-md border border-[#262930] bg-[#111214] px-2.5 py-0.5 font-mono uppercase text-[#9ca3af]">
                {interview.nivel}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[#9ca3af]">
                <Clock size={13} />
                {formatDuration(interview.duracao_seg)}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#f3f4f6]">
              {interview.empresa_vaga}
            </h1>
            <p className="text-sm leading-relaxed text-[#d1d5db]">
              {interview.resumo_geral ??
                'Clique em gerar análise para classificar cada resposta da entrevista.'}
            </p>

            {interview.status !== 'concluida' && evaluatedTurns.length > 0 && (
              <button
                type="button"
                onClick={() => void handleGenerateManual()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] hover:bg-white cursor-pointer"
              >
                <Crown size={14} />
                Gerar análise
              </button>
            )}
          </div>
        </section>

        {/* Distribuição dos 5 Lances */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {MOVE_ORDER.map((move) => {
            const meta = MOVE_META[move];
            const count = interview.metricas_lances?.[move] ?? 0;
            return (
              <div
                key={move}
                className="rounded-xl border border-[#262930] bg-[#16181c] p-4 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs text-[#9ca3af]">{meta.label}</p>
                  <p className="font-mono text-2xl font-bold text-[#f3f4f6]">{count}</p>
                </div>
                <span
                  className={cn(
                    'grid h-9 w-9 place-items-center rounded-lg border font-mono text-xs font-bold',
                    meta.badge,
                  )}
                >
                  {meta.symbol}
                </span>
              </div>
            );
          })}
        </section>

        {/* Pontos Fortes & Onde Melhorar */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#262930] bg-[#16181c] p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#f3f4f6]">
              <CheckCircle2 size={16} className="text-emerald-400" />
              Pontos fortes
            </h2>
            <ul className="space-y-2 text-sm text-[#d1d5db]">
              {(interview.pontos_fortes ?? []).map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#262930] bg-[#16181c] p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#f3f4f6]">
              <TrendingUp size={16} className="text-amber-400" />
              Onde melhorar
            </h2>
            <ul className="space-y-2 text-sm text-[#d1d5db]">
              {(interview.pontos_melhoria ?? []).map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Timeline Comentada */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2 text-[#f3f4f6]">
            <Target size={18} className="text-[#9ca3af]" />
            Lances e sugestões de resposta
          </h2>

          {evaluatedTurns.length === 0 ? (
            <div className="rounded-xl border border-[#262930] bg-[#16181c] p-6 text-sm text-[#9ca3af] flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-400" />
              Nenhum turno respondido nesta sessão ainda.
            </div>
          ) : (
            <div className="space-y-4">
              {evaluatedTurns.map((turn) => {
                const moveKey: MoveClassification = turn.classificacao_lance ?? 'bom';
                const meta = MOVE_META[moveKey];
                const star = turn.star_componentes ?? {};
                return (
                  <article
                    key={turn.id}
                    className="rounded-xl border border-[#262930] bg-[#16181c] p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium text-[#9ca3af]">
                          Turno {turn.ordem}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold',
                            meta.badge,
                          )}
                        >
                          <span className="font-mono">{meta.symbol}</span>
                          <span>{meta.label}</span>
                        </span>
                        {turn.nota_lance !== null && (
                          <span className="font-mono text-xs font-medium text-[#d1d5db]">
                            {turn.nota_lance}/100
                          </span>
                        )}
                      </div>

                      {/* Selos STAR */}
                      <div className="flex items-center gap-1" title="Método STAR detectado">
                        {(['s', 't', 'a', 'r'] as const).map((letter) => {
                          const hit = Boolean(star[letter]);
                          return (
                            <span
                              key={letter}
                              className={cn(
                                'grid h-6 w-6 place-items-center rounded-md border font-mono text-[11px] font-semibold uppercase',
                                hit
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : 'border-[#262930] bg-[#111214] text-[#6b7280]',
                              )}
                            >
                              {letter}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2 text-sm">
                      <p className="text-[#d1d5db]">
                        <strong className="text-[#f3f4f6]">{interviewer.nome}:</strong>{' '}
                        {turn.pergunta_ia}
                      </p>
                      <p className="rounded-lg border border-[#24272f] bg-[#111214] p-3 text-[#d1d5db]">
                        <strong className="text-[#f3f4f6]">Sua resposta:</strong>{' '}
                        {turn.resposta_usuario}
                      </p>
                    </div>

                    {turn.feedback_ia && (
                      <p className="text-xs leading-relaxed text-[#9ca3af]">
                        <strong className="text-[#e5e7eb]">Avaliação:</strong>{' '}
                        {turn.feedback_ia}
                      </p>
                    )}

                    {turn.resposta_ideal && (
                      <div className="rounded-lg border border-[#24272f] border-l-2 border-l-cyan-400 bg-[#111214] p-3.5 text-xs leading-relaxed text-[#d1d5db] space-y-1">
                        <p className="font-mono font-semibold text-cyan-300 uppercase tracking-wider text-[11px]">
                          Melhor resposta sugerida (com base no seu currículo)
                        </p>
                        <p>{turn.resposta_ideal}</p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default ReportPage;
