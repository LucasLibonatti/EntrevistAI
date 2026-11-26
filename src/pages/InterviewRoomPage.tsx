import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Captions,
  Lightbulb,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { useMediaPreview } from '../hooks/useMediaPreview';
import { fetchInterviewById, updateInterviewStatus } from '../lib/api';
import { cn } from '../lib/cn';
import { getDemoInterview, updateDemoInterviewStatus } from '../lib/demoStorage';
import type {
  AvatarExpression,
  InterviewDetail,
  InterviewerInfo,
  InterviewTurn,
} from '../types/interview';

const EXPRESSION_LABELS: Record<AvatarExpression, string> = {
  neutro: 'Atento',
  sorriso: 'Acolhedor',
  pensativo: 'Analisando',
  cetico: 'Cético',
  surpreso: 'Curioso',
  serio: 'Direto',
};

const STAGE_LABELS: Record<string, string> = {
  abertura: 'Abertura',
  trajetoria: 'Trajetória',
  star: 'STAR',
  tecnica: 'Técnica',
  situacional: 'Situacional',
  fit_valores: 'Fit & Valores',
  pegadinha: 'Pressão',
  encerramento: 'Encerramento',
};

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function InterviewRoomPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading: authLoading, demoMode } = useAuth();

  const initialMediaState = (location.state as {
    initialVideo?: boolean;
    initialAudio?: boolean;
  } | null) ?? { initialVideo: true, initialAudio: true };

  const media = useMediaPreview({
    initialVideo: initialMediaState.initialVideo ?? true,
    initialAudio: initialMediaState.initialAudio ?? true,
    autoStart: true,
  });

  const [interview, setInterview] = useState<InterviewDetail | null>(null);
  const [interviewer, setInterviewer] = useState<InterviewerInfo | null>(null);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  const [captionsOn, setCaptionsOn] = useState(true);
  const [sidePanelOpen, setSidePanelOpen] = useState(true);
  const [hintOpen, setHintOpen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const exitCancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (el) el.srcObject = media.stream;
  }, [media.stream]);

  useEffect(() => {
    if (authLoading || !user || !id) return;

    let active = true;

    const load = async () => {
      try {
        if (demoMode) {
          await Promise.resolve();
          const rec = getDemoInterview(id);
          if (!rec) throw new Error('Entrevista local não encontrada.');
          if (!active) return;
          setRoomError(null);
          setInterview(rec.interview);
          setInterviewer(rec.interviewer);
          setTurns(rec.turns);
          setElapsedSec(rec.interview.duracao_seg);
        } else {
          const data = await fetchInterviewById(id);
          if (!active) return;
          setRoomError(null);
          setInterview(data.interview);
          setInterviewer(data.interviewer);
          setTurns(data.turns);
          setElapsedSec(data.interview.duracao_seg);
        }
      } catch (err) {
        if (!active) return;
        setRoomError(err instanceof Error ? err.message : 'Erro ao abrir a sala.');
      } finally {
        if (active) setLoadingRoom(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [authLoading, demoMode, id, user]);

  useEffect(() => {
    if (!interview || interview.status !== 'em_andamento') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [interview]);

  useEffect(() => {
    if (!confirmExitOpen) return;
    exitCancelBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmExitOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmExitOpen]);

  if (!authLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  const currentTurn = turns[turns.length - 1] ?? null;

  const handleConfirmExit = async () => {
    media.stopMedia();
    if (interview) {
      if (demoMode) {
        updateDemoInterviewStatus(interview.id, 'cancelada', elapsedSec);
      } else {
        await updateInterviewStatus(interview.id, 'cancelada', elapsedSec).catch(() => {});
      }
    }
    navigate('/historico');
  };

  if (loadingRoom) {
    return (
      <div className="min-h-screen grid place-items-center bg-zinc-950 text-zinc-300 text-sm">
        Preparando sala estilo Google Meet...
      </div>
    );
  }

  if (roomError || !interview || !interviewer) {
    return (
      <div className="min-h-screen grid place-items-center bg-zinc-950 p-6 text-zinc-100">
        <div className="max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center space-y-4">
          <h1 className="text-lg font-bold">Sala indisponível</h1>
          <p className="text-sm text-zinc-400">
            {roomError ?? 'Não foi possível localizar esta simulação.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/lobby')}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-zinc-950 cursor-pointer"
          >
            Voltar para o Lobby
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-950 px-5 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 shrink-0">
            <Sparkles size={13} />
            {interviewer.nome}
          </span>
          <h1 className="truncate text-sm font-semibold text-zinc-200">
            {interview.empresa_vaga}
          </h1>
          {currentTurn && (
            <span className="hidden sm:inline-block rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[11px] text-zinc-400">
              Etapa: {STAGE_LABELS[currentTurn.etapa] ?? currentTurn.etapa}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-xs text-zinc-300">
            {formatClock(elapsedSec)}
          </span>
          <span className="hidden md:inline-block text-[11px] text-zinc-500">
            {demoMode ? 'Sessão Local' : 'Neon Sync'}
          </span>
        </div>
      </header>

      {/* Main Content: Meet Grid + Side Panel */}
      <div className="flex flex-1 min-h-0 overflow-hidden p-4 gap-4">
        <div className="relative flex flex-1 flex-col min-w-0 gap-4">
          <div className="grid flex-1 min-h-0 gap-4 md:grid-cols-2">
            {/* Tile Entrevistador */}
            <section className="relative flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-950 p-6">
              <div className="absolute top-4 left-4 flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950/80 px-3 py-1 text-xs text-zinc-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{EXPRESSION_LABELS[currentTurn?.expressao_ia ?? 'neutro']}</span>
              </div>

              <div className="relative grid h-28 w-28 place-items-center rounded-full border-2 border-emerald-500/50 bg-emerald-500/10 text-emerald-300 shadow-xl shadow-emerald-950/40">
                <UserRound size={52} />
                <span className="absolute -inset-2 rounded-full border border-emerald-500/20 animate-ping" />
              </div>

              <div className="mt-4 text-center space-y-1">
                <p className="text-lg font-bold text-zinc-100">{interviewer.nome}</p>
                <p className="text-xs text-zinc-400">{interviewer.titulo}</p>
              </div>

              <div className="absolute bottom-4 left-4 rounded-lg bg-black/50 px-2.5 py-1 text-xs font-medium text-zinc-200 backdrop-blur">
                {interviewer.nome} (IA)
              </div>
            </section>

            {/* Tile Candidato */}
            <section className="relative flex items-center justify-center overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900">
              {media.stream && media.cameraEnabled ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-zinc-400">
                  <div className="grid h-20 w-20 place-items-center rounded-full bg-zinc-800 text-xl font-bold text-zinc-200">
                    {(user?.name ?? 'C').slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-xs text-zinc-500">Câmera desligada</span>
                </div>
              )}

              <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-lg bg-black/60 px-2.5 py-1 text-xs font-medium text-zinc-200 backdrop-blur">
                {media.micEnabled ? (
                  <Mic size={13} className="text-emerald-400" />
                ) : (
                  <MicOff size={13} className="text-rose-400" />
                )}
                <span>{user?.name ?? 'Você'}</span>
              </div>
            </section>
          </div>

          {/* Legendas em Tempo Real (CC) */}
          {captionsOn && currentTurn && (
            <div className="mx-auto w-full max-w-3xl rounded-2xl border border-zinc-800 bg-zinc-900/95 px-5 py-3 text-center shadow-lg">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-1">
                {interviewer.nome}
              </p>
              <p className="text-sm leading-relaxed text-zinc-100">{currentTurn.pergunta_ia}</p>
            </div>
          )}
        </div>

        {/* Painel Lateral (Transcrição + Dica Rápida) */}
        {sidePanelOpen && (
          <aside className="hidden lg:flex w-80 xl:w-96 flex-col rounded-3xl border border-zinc-800 bg-zinc-900/60 overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <h2 className="text-sm font-bold text-zinc-200">Transcrição & Apoio</h2>
              <button
                type="button"
                onClick={() => setSidePanelOpen(false)}
                aria-label="Fechar painel lateral"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {hintOpen && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Lightbulb size={14} />
                    <span>Dica Tática do Turno</span>
                  </div>
                  <p className="text-xs leading-relaxed text-amber-100/90">
                    {currentTurn?.dica_interna ??
                      'Estruture sua resposta em Situação, Tarefa, Ação individual e Resultado mensurável.'}
                  </p>
                </div>
              )}

              <div className="space-y-3">
                {turns.map((turn) => (
                  <div
                    key={turn.id}
                    className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="font-semibold text-emerald-400">
                        Turno {turn.ordem} · {interviewer.nome}
                      </span>
                      <span>{STAGE_LABELS[turn.etapa] ?? turn.etapa}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-200">{turn.pergunta_ia}</p>
                    {turn.resposta_usuario && (
                      <p className="border-t border-zinc-800 pt-2 text-xs text-zinc-400">
                        <strong className="text-zinc-300">Você:</strong> {turn.resposta_usuario}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-zinc-800 p-3.5 space-y-2 bg-zinc-950/50">
              <textarea
                rows={2}
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder="Rascunho de resposta (STT Whisper + Groq LLM chegam na Fase 4)..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 outline-none focus:border-emerald-500 resize-none"
              />
              <p className="text-[11px] text-zinc-500">
                Layout da chamada pronto. Pipeline de voz ao vivo e turnos dinâmicos entram na Fase 4.
              </p>
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Meet Controls */}
      <footer className="border-t border-zinc-800/80 bg-zinc-950 px-5 py-3.5">
        <div className="mx-auto flex max-w-3xl items-center justify-center gap-3">
          <button
            type="button"
            onClick={media.toggleMic}
            aria-label={media.micEnabled ? 'Silenciar microfone' : 'Ativar microfone'}
            className={cn(
              'grid h-12 w-12 place-items-center rounded-full border transition cursor-pointer',
              media.micEnabled
                ? 'border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                : 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500',
            )}
          >
            {media.micEnabled ? <Mic size={20} /> : <MicOff size={20} />}
          </button>

          <button
            type="button"
            onClick={media.toggleCamera}
            aria-label={media.cameraEnabled ? 'Desligar câmera' : 'Ligar câmera'}
            className={cn(
              'grid h-12 w-12 place-items-center rounded-full border transition cursor-pointer',
              media.cameraEnabled
                ? 'border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                : 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500',
            )}
          >
            {media.cameraEnabled ? <Camera size={20} /> : <CameraOff size={20} />}
          </button>

          <button
            type="button"
            onClick={() => setCaptionsOn((prev) => !prev)}
            aria-label={captionsOn ? 'Ocultar legendas' : 'Mostrar legendas'}
            className={cn(
              'grid h-12 w-12 place-items-center rounded-full border transition cursor-pointer',
              captionsOn
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700',
            )}
          >
            <Captions size={20} />
          </button>

          <button
            type="button"
            onClick={() => {
              setHintOpen((prev) => !prev);
              setSidePanelOpen(true);
            }}
            aria-label="Pedir dica rápida"
            className={cn(
              'grid h-12 w-12 place-items-center rounded-full border transition cursor-pointer',
              hintOpen
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700',
            )}
          >
            <Lightbulb size={20} />
          </button>

          <button
            type="button"
            onClick={() => setSidePanelOpen((prev) => !prev)}
            aria-label="Alternar painel de transcrição"
            className={cn(
              'hidden lg:grid h-12 w-12 place-items-center rounded-full border transition cursor-pointer',
              sidePanelOpen
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700',
            )}
          >
            <MessageSquareText size={20} />
          </button>

          <button
            type="button"
            onClick={() => setConfirmExitOpen(true)}
            aria-label="Encerrar chamada"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-bold text-white transition hover:bg-rose-500 cursor-pointer"
          >
            <PhoneOff size={18} />
            <span className="hidden sm:inline">Encerrar</span>
          </button>
        </div>
      </footer>

      {/* Modal de Confirmação de Encerramento */}
      {confirmExitOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-dialog-title"
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl space-y-4">
            <h2 id="exit-dialog-title" className="text-lg font-bold text-zinc-100">
              Encerrar simulação?
            </h2>
            <p className="text-sm text-zinc-400">
              Você pode encerrar a chamada agora e retomar ou iniciar outra sessão pelo histórico.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                ref={exitCancelBtnRef}
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 cursor-pointer"
              >
                Continuar na sala
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmExit()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
              >
                Encerrar chamada
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default InterviewRoomPage;
