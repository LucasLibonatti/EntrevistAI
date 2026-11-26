import { useEffect, useState } from 'react';
import { Clock, Play, Plus, Trophy } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { fetchInterviews } from '../lib/api';
import { cn } from '../lib/cn';
import { listDemoInterviews } from '../lib/demoStorage';
import type { InterviewSummary } from '../types/interview';

const STATUS_BADGES: Record<string, { label: string; style: string }> = {
  em_andamento: {
    label: 'Em andamento',
    style: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  },
  avaliando: {
    label: 'Avaliando',
    style: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
  concluida: {
    label: 'Concluída',
    style: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  cancelada: {
    label: 'Encerrada',
    style: 'border-zinc-700 bg-zinc-800 text-zinc-300',
  },
};

function formatDuration(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export function HistoryPage() {
  const { user, loading: authLoading, demoMode } = useAuth();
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
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-5xl px-5 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Histórico de Simulações</h1>
            <p className="text-sm text-zinc-400">
              Acompanhe suas entrevistas recentes e retome ou inicie novos treinos.
            </p>
          </div>
          <Link
            to="/lobby"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
          >
            <Plus size={15} />
            Nova simulação
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
            Carregando histórico...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-10 text-center space-y-3">
            <p className="text-base font-semibold text-zinc-200">
              Você ainda não iniciou nenhuma simulação.
            </p>
            <p className="text-sm text-zinc-400">
              Vá para o Lobby, escolha uma persona e faça sua primeira entrevista simulada.
            </p>
            <div className="pt-2">
              <Link
                to="/lobby"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950"
              >
                Ir para o Lobby
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-3">
            {items.map((item) => {
              const badge = STATUS_BADGES[item.status] ?? STATUS_BADGES.cancelada;
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                          badge.style,
                        )}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs font-medium text-emerald-400">
                        {item.interviewer_nome ?? item.interviewer_id}
                      </span>
                      <span className="text-xs text-zinc-500 uppercase">{item.nivel}</span>
                    </div>
                    <h2 className="text-base font-bold text-zinc-100">{item.empresa_vaga}</h2>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} />
                        {formatDuration(item.duracao_seg)}
                      </span>
                      {item.score_precisao !== null && (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                          <Trophy size={13} />
                          Precisão: {item.score_precisao}%
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(item.status === 'concluida' || item.status === 'avaliando') && (
                      <Link
                        to={`/relatorio/${item.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
                      >
                        <Trophy size={13} />
                        Ver Relatório
                      </Link>
                    )}
                    <Link
                      to={`/entrevista/${item.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700"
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
