import { useEffect, useState } from 'react';
import { Clock, Play, Plus, Trophy } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import { fetchInterviews } from '../lib/api';
import { cn } from '../lib/cn';
import { listDemoInterviews } from '../lib/demoStorage';
import type { InterviewSummary } from '../types/interview';

const STATUS_META: Record<string, { label: string; dot: string }> = {
  em_andamento: {
    label: 'Em andamento',
    dot: 'bg-sky-400',
  },
  avaliando: {
    label: 'Avaliando',
    dot: 'bg-amber-400',
  },
  concluida: {
    label: 'Concluída',
    dot: 'bg-emerald-400',
  },
  cancelada: {
    label: 'Encerrada',
    dot: 'bg-[#6b7280]',
  },
};

function formatDuration(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export function HistoryPage() {
  const { user, loading: authLoading, demoMode } = useAuth();
  const { t } = usePreferences();
  const [items, setItems] = useState<InterviewSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;

    const load = async () => {
      try {
        if (demoMode) {
          await Promise.resolve();
          if (active) {
            setError(null);
            setItems(listDemoInterviews());
          }
        } else {
          const data = await fetchInterviews();
          if (active) {
            setError(null);
            setItems(data);
          }
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Erro ao carregar histórico.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [authLoading, demoMode, user]);

  if (!authLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-5 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('Histórico')}</h1>
            <p className="text-sm text-[#9ca3af]">{t('Suas simulações recentes.')}</p>
          </div>
          <Link
            to="/preparacao"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] transition hover:bg-white"
          >
            <Plus size={15} />
            {t('Nova simulação')}
          </Link>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-[#262930] bg-[#16181c] p-8 text-center text-sm text-[#9ca3af]">
            {t('Carregando histórico...')}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-[#262930] bg-[#16181c] p-10 text-center space-y-3">
            <p className="text-base font-semibold text-[#f3f4f6]">{t('Nenhuma simulação ainda.')}</p>
            <p className="text-sm text-[#9ca3af]">
              Escolha um entrevistador e faça sua primeira prática.
            </p>
            <div className="pt-2">
              <Link
                to="/preparacao"
                className="inline-flex items-center gap-2 rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] transition hover:bg-white"
              >
                {t('Preparar entrevista')}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-3">
            {items.map((item) => {
              const statusMeta = STATUS_META[item.status] ?? STATUS_META.cancelada;
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#262930] bg-[#16181c] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition hover:border-[#343842]"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#d1d5db]">
                        <span className={cn('h-1.5 w-1.5 rounded-full', statusMeta.dot)} />
                        {statusMeta.label}
                      </span>
                      <span className="text-[#6b7280]">·</span>
                      <span className="font-medium text-[#e5e7eb]">
                        {item.interviewer_nome ?? item.interviewer_id}
                      </span>
                      <span className="font-mono text-[11px] uppercase text-[#6b7280]">
                        {item.nivel}
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-[#f3f4f6]">{item.empresa_vaga}</h2>
                    <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-[#9ca3af]">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} />
                        {formatDuration(item.duracao_seg)}
                      </span>
                      {item.score_precisao !== null && (
                        <span className="inline-flex items-center gap-1 text-[#f3f4f6] font-medium">
                          <Trophy size={13} className="text-amber-300" />
                          Precisão: {item.score_precisao}%
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(item.status === 'concluida' || item.status === 'avaliando') && (
                      <Link
                        to={`/relatorio/${item.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] transition hover:bg-white"
                      >
                        <Trophy size={13} />
                        Ver relatório
                      </Link>
                    )}
                    <Link
                      to={`/entrevista/${item.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-4 py-2 text-xs font-medium text-[#e5e7eb] transition hover:border-[#343842] hover:bg-[#23272e]"
                    >
                      <Play size={13} />
                      {item.status === 'em_andamento' ? 'Continuar sala' : 'Abrir sala'}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default HistoryPage;
