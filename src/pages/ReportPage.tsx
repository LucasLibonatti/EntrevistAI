import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Printer,
  Sparkles,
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
  { symbol: string; label: string; badge: string; ring: string }
> = {
  brilhante: {
    symbol: '!!',
    label: 'Brilhante',
    badge: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
    ring: 'text-cyan-300',
  },
  excelente: {
    symbol: '!',
    label: 'Excelente',
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    ring: 'text-emerald-300',
  },
  bom: {
    symbol: '✓',
    label: 'Bom',
    badge: 'border-lime-500/40 bg-lime-500/15 text-lime-300',
    ring: 'text-lime-300',
  },
  imprecisao: {
    symbol: '?!',
    label: 'Imprecisão',
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    ring: 'text-amber-300',
  },
  capivarada: {
    symbol: '??',
    label: 'Capivarada',
    badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    ring: 'text-rose-300',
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
      toast.success('Análise pós-jogo concluída!');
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
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <Navbar />
        <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-24 text-center space-y-4">
          <Loader2 size={32} className="animate-spin text-emerald-400" />
          <h1 className="text-xl font-bold">
            {evaluating
              ? 'Analisando seus lances no estilo Chess.com...'
              : 'Carregando relatório...'}
          </h1>
          <p className="text-sm text-zinc-400">
            Avaliando método STAR, aderência à vaga e preparando a Melhor Jogada Sugerida com base
            no seu currículo real.
          </p>
        </div>
      </div>
    );
  }

  if (error || !interview || !interviewer) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <Navbar />
        <div className="mx-auto max-w-md px-6 py-20 text-center space-y-4">
          <h1 className="text-xl font-bold">Não foi possível gerar o relatório</h1>
          <p className="text-sm text-zinc-400">{error ?? 'Entrevista indisponível.'}</p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => navigate('/historico')}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Ir para Histórico
            </button>
            {id && (
              <button
                type="button"
                onClick={() => navigate(`/entrevista/${id}`)}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
              >
                Voltar para Sala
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
  const strokeDashoffset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;

  const evaluatedTurns = turns.filter(
    (t) => typeof t.resposta_usuario === 'string' && t.resposta_usuario.trim().length > 0,
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-5xl px-5 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            to="/historico"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-zinc-100"
          >
            <ArrowLeft size={14} />
            Voltar para Histórico
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            >
              <Printer size={14} />
              Imprimir / PDF
            </button>
            <Link
              to="/lobby"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
            >
              <Sparkles size={14} />
              Nova simulação
            </Link>
          </div>
        </div>

        {/* Hero do Relatório: Precisão + Resumo */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 sm:p-8 grid gap-6 md:grid-cols-[auto_1fr] items-center">
          <div className="relative mx-auto grid h-36 w-36 place-items-center">
            <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="#27272a"
                strokeWidth="10"
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke={score >= 80 ? '#10b981' : score >= 60 ? '#f59e0b' : '#f43f5e'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="absolute text-center">
              <span className="block text-2xl font-extrabold text-zinc-100">
                {score.toFixed(0)}%
              </span>
              <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                Precisão
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-semibold text-emerald-300">
                {interviewer.nome}
              </span>
              <span className="rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 uppercase text-zinc-300">
                {interview.nivel}
              </span>
              <span className="inline-flex items-center gap-1 text-zinc-400">
                <Clock size={13} />
                {formatDuration(interview.duracao_seg)}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight">{interview.empresa_vaga}</h1>
            <p className="text-sm leading-relaxed text-zinc-300">
              {interview.resumo_geral ??
                'Clique em gerar análise para classificar cada resposta no formato Chess.com.'}
            </p>

            {interview.status !== 'concluida' && evaluatedTurns.length > 0 && (
              <button
                type="button"
                onClick={() => void handleGenerateManual()}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
              >
                <Crown size={14} />
                Gerar Análise Chess.com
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
                className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs text-zinc-400">{meta.label}</p>
                  <p className="text-2xl font-extrabold text-zinc-100">{count}</p>
                </div>
                <span
                  className={cn(
                    'grid h-9 w-9 place-items-center rounded-xl border text-xs font-black',
                    meta.badge,
                  )}
                >
                  {meta.symbol}
                </span>
              </div>
            );
          })}
        </section>

        {/* Pontos Fortes & Pontos de Melhoria */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-300">
              <CheckCircle2 size={16} />
              Pontos Fortes
            </h2>
            <ul className="space-y-2 text-sm text-zinc-300">
              {(interview.pontos_fortes ?? []).map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-amber-300">
              <TrendingUp size={16} />
              Onde Evoluir
            </h2>
            <ul className="space-y-2 text-sm text-zinc-300">
              {(interview.pontos_melhoria ?? []).map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Timeline Comentada */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
            <Target size={18} className="text-emerald-400" />
            Timeline Comentada & Melhor Jogada Sugerida
          </h2>

          {evaluatedTurns.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 text-sm text-zinc-400 flex items-center gap-2">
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
                    className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-zinc-400">
                          Turno {turn.ordem}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold',
                            meta.badge,
                          )}
                        >
                          <span>{meta.symbol}</span>
                          <span>{meta.label}</span>
                        </span>
                        {turn.nota_lance !== null && (
                          <span className="text-xs font-semibold text-zinc-300">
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
                                'grid h-6 w-6 place-items-center rounded-md border text-[11px] font-bold uppercase',
                                hit
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : 'border-zinc-800 bg-zinc-950 text-zinc-600',
                              )}
                            >
                              {letter}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2 text-sm">
                      <p className="text-zinc-300">
                        <strong className="text-zinc-100">{interviewer.nome}:</strong>{' '}
                        {turn.pergunta_ia}
                      </p>
                      <p className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-zinc-300">
                        <strong className="text-emerald-400">Sua resposta:</strong>{' '}
                        {turn.resposta_usuario}
                      </p>
                    </div>

                    {turn.feedback_ia && (
                      <p className="text-xs leading-relaxed text-zinc-400">
                        <strong className="text-zinc-200">Análise do Recrutador:</strong>{' '}
                        {turn.feedback_ia}
                      </p>
                    )}

                    {turn.resposta_ideal && (
                      <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-3.5 text-xs leading-relaxed text-cyan-100 space-y-1">
                        <p className="font-bold text-cyan-300 uppercase tracking-wider text-[11px]">
                          Melhor Jogada Sugerida (ancorada no seu currículo)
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
