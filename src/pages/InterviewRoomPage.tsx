import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Captions,
  Crown,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Navigate, Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { InterviewerAvatar } from '../components/InterviewerAvatar';
import { useAuth } from '../context/authContext';
import { useToast } from '../context/toastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useMediaPreview } from '../hooks/useMediaPreview';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import {
  ApiError,
  evaluateInterview,
  fetchInterviewById,
  requestQuickHint,
  submitInterviewAnswer,
  transcribeAudio,
  updateInterviewStatus,
} from '../lib/api';
import { cn } from '../lib/cn';
import {
  evaluateDemoInterview,
  getDemoInterview,
  getDemoQuickHint,
  submitDemoAnswer,
  updateDemoInterviewStatus,
} from '../lib/demoStorage';
import type {
  AvatarExpression,
  InterviewDetail,
  InterviewerInfo,
  InterviewTurn,
  QuickHintReply,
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
  const { user, profile, loading: authLoading, demoMode } = useAuth();

  const initialMediaState = (location.state as {
    initialVideo?: boolean;
    initialAudio?: boolean;
  } | null) ?? { initialVideo: true, initialAudio: true };

  const media = useMediaPreview({
    initialVideo: initialMediaState.initialVideo ?? true,
    initialAudio: initialMediaState.initialAudio ?? true,
    autoStart: true,
  });
  const recorder = useVoiceRecorder();
  const speechRec = useSpeechRecognition();
  const tts = useSpeechSynthesis();
  const { speak: speakTts, stopSpeaking } = tts;
  const toast = useToast();

  const [voiceInputMode, setVoiceInputMode] = useState<'browser' | 'cloud'>('cloud');

  const [interview, setInterview] = useState<InterviewDetail | null>(null);
  const [interviewer, setInterviewer] = useState<InterviewerInfo | null>(null);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  const [captionsOn, setCaptionsOn] = useState(true);
  const [sidePanelOpen, setSidePanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [hintOpen, setHintOpen] = useState(false);
  const [activeHint, setActiveHint] = useState<QuickHintReply | null>(null);
  const [loadingHint, setLoadingHint] = useState(false);
  const [hintUsedThisTurn, setHintUsedThisTurn] = useState(false);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState('');
  const [processingStep, setProcessingStep] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ message: string; code?: string } | null>(null);

  const attachVideo = useCallback(
    (element: HTMLVideoElement | null) => {
      if (element && element.srcObject !== media.stream) {
        element.srcObject = media.stream;
      }
    },
    [media.stream],
  );
  const exitDialogRef = useRef<HTMLDivElement | null>(null);
  const turnStartTimeRef = useRef<number>(0);
  const spokenTurnIdRef = useRef<string | null>(null);
  const pendingPauseRef = useRef<number>(0);

  useFocusTrap(confirmExitOpen, exitDialogRef, () => setConfirmExitOpen(false));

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
          turnStartTimeRef.current = Date.now();
        } else {
          const data = await fetchInterviewById(id);
          if (!active) return;
          setRoomError(null);
          setInterview(data.interview);
          setInterviewer(data.interviewer);
          setTurns(data.turns);
          setElapsedSec(data.interview.duracao_seg);
          turnStartTimeRef.current = Date.now();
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

  const currentTurn = turns[turns.length - 1] ?? null;

  useEffect(() => {
    if (!currentTurn || !interviewer || currentTurn.resposta_usuario) return;
    if (spokenTurnIdRef.current === currentTurn.id) return;
    const delaySec = pendingPauseRef.current;
    pendingPauseRef.current = 0;
    const timer = window.setTimeout(() => {
      spokenTurnIdRef.current = currentTurn.id;
      speakTts(currentTurn.pergunta_ia, interviewer.id, delaySec, {
        useServerTts: true,
        interviewId: interview?.id,
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [currentTurn, interview?.id, interviewer, speakTts]);

  const sendAnswer = useCallback(
    async (text: string) => {
      if (!interview || !interviewer) return;
      const clean = text.trim();
      if (!clean || interview.status !== 'em_andamento') return;

      setActionError(null);
      setProcessingStep('Entrevistador formulando próxima pergunta...');
      stopSpeaking();

      const spentSec = turnStartTimeRef.current
        ? Math.max(1, Math.round((Date.now() - turnStartTimeRef.current) / 1000))
        : 10;

      try {
        const res = demoMode
          ? submitDemoAnswer(interview.id, clean, spentSec, hintUsedThisTurn)
          : await submitInterviewAnswer(interview.id, {
              resposta_usuario: clean,
              tempo_resposta_seg: spentSec,
              dica_usada: hintUsedThisTurn,
            });

        if (!res) {
          throw new Error('Não foi possível registrar sua resposta.');
        }

        setDraftAnswer('');
        setHintOpen(false);
        setActiveHint(null);
        setHintUsedThisTurn(false);
        turnStartTimeRef.current = Date.now();
        pendingPauseRef.current = res.replyMeta.pausa_antes_seg ?? 0;

        setTurns((prev) => {
          const updated = prev.map((t) =>
            t.id === res.answeredTurn.id ? res.answeredTurn : t,
          );
          if (res.nextTurn) {
            const nextWithHint: InterviewTurn = {
              ...res.nextTurn,
              dica_interna: res.replyMeta.dica_interna,
            };
            return [...updated, nextWithHint];
          }
          return updated;
        });

        setInterview((prev) =>
          prev ? { ...prev, status: res.interviewStatus } : prev,
        );
      } catch (err) {
        setActionError({
          message: err instanceof Error ? err.message : 'Erro ao processar sua resposta.',
          code: err instanceof ApiError ? err.code : 'ENT-ROOM-ERR',
        });
      } finally {
        setProcessingStep(null);
      }
    },
    [demoMode, hintUsedThisTurn, interview, interviewer, stopSpeaking],
  );

  const handleToggleVoiceRecord = async () => {
    if (!interview || interview.status !== 'em_andamento' || processingStep) return;
    setActionError(null);

    if (voiceInputMode === 'browser' && speechRec.supported) {
      if (!speechRec.isListening) {
        stopSpeaking();
        speechRec.startListening(() => {
          setVoiceInputMode('cloud');
          toast.info(
            'O navegador bloqueou a voz ao vivo. Alternado para reconhecimento na nuvem.',
          );
          void recorder.startRecording(media.stream);
        });
        return;
      }

      const transcript = speechRec.stopListening();
      if (!transcript) {
        setActionError({
          message: 'Não detectei fala. Chegue mais perto do microfone ou troque para Voz: Nuvem.',
        });
        return;
      }
      await sendAnswer(transcript);
      return;
    }

    if (demoMode) {
      setActionError({
        message: 'No modo local, digite sua resposta ou entre na sua conta para transcrever áudio na nuvem.',
      });
      return;
    }

    if (!recorder.isRecording) {
      stopSpeaking();
      await recorder.startRecording(media.stream);
      return;
    }

    const audioBlob = await recorder.stopRecording();
    if (!audioBlob || audioBlob.size === 0) {
      setActionError({
        message: 'Nenhum áudio capturado. Tente falar mais perto do microfone.',
      });
      return;
    }

    setProcessingStep('Transcrevendo sua fala...');
    try {
      const stt = await transcribeAudio(audioBlob, interview.id);
      if (!stt.text) {
        setActionError({
          message: 'Não detectei fala clara no áudio. Tente gravar novamente ou envie por texto.',
        });
        setProcessingStep(null);
        return;
      }
      await sendAnswer(stt.text);
    } catch (err) {
      setProcessingStep(null);
      setActionError({
        message: err instanceof Error ? err.message : 'Falha na transcrição de áudio.',
        code: err instanceof ApiError ? err.code : 'ENT-STT-ERR',
      });
    }
  };

  const handleTextSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftAnswer.trim() || processingStep) return;
    await sendAnswer(draftAnswer);
  };

  const handleRequestHint = async () => {
    if (!interview || !currentTurn) return;
    if (hintOpen && activeHint) {
      setHintOpen(false);
      return;
    }

    setSidePanelOpen(true);
    setHintOpen(true);
    setHintUsedThisTurn(true);
    setLoadingHint(true);
    setActionError(null);

    try {
      if (demoMode) {
        setActiveHint(getDemoQuickHint(interview.interviewer_id, currentTurn.pergunta_ia));
      } else {
        const res = await requestQuickHint(interview.id);
        setActiveHint(res.hint);
      }
    } catch (err) {
      setActionError({
        message: err instanceof Error ? err.message : 'Erro ao buscar dica rápida.',
        code: err instanceof ApiError ? err.code : 'ENT-HINT-ERR',
      });
    } finally {
      setLoadingHint(false);
    }
  };

  const hasAnsweredTurns = turns.some(
    (t) => typeof t.resposta_usuario === 'string' && t.resposta_usuario.trim().length > 0,
  );

  const isListeningOrRecording =
    (voiceInputMode === 'browser' && speechRec.isListening) || recorder.isRecording;

  const handleFinishAndEvaluate = async () => {
    if (!interview) return;
    tts.stopSpeaking();
    speechRec.stopListening();
    recorder.cancelRecording();
    media.stopMedia();
    setConfirmExitOpen(false);
    setProcessingStep('Gerando análise das suas respostas...');

    try {
      if (demoMode) {
        evaluateDemoInterview(interview.id, elapsedSec);
      } else {
        await evaluateInterview(interview.id, elapsedSec);
      }
      toast.success('Relatório gerado!');
      navigate(`/relatorio/${interview.id}`);
    } catch (err) {
      setProcessingStep(null);
      const msg = err instanceof Error ? err.message : 'Erro ao gerar relatório.';
      setActionError({
        message: msg,
        code: err instanceof ApiError ? err.code : 'ENT-EVAL-ERR',
      });
      toast.error(msg);
    }
  };

  const handleConfirmExit = async () => {
    tts.stopSpeaking();
    speechRec.stopListening();
    recorder.cancelRecording();
    media.stopMedia();
    if (interview && interview.status === 'em_andamento') {
      if (demoMode) {
        updateDemoInterviewStatus(interview.id, 'cancelada', elapsedSec);
      } else {
        await updateInterviewStatus(interview.id, 'cancelada', elapsedSec).catch(() => {});
      }
    }
    navigate('/historico');
  };

  if (!authLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  if (loadingRoom) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#111214] text-[#9ca3af] text-sm">
        Preparando sala...
      </div>
    );
  }

  if (roomError || !interview || !interviewer) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#111214] p-6 text-[#f3f4f6]">
        <div className="max-w-md rounded-xl border border-[#262930] bg-[#16181c] p-6 text-center space-y-4">
          <h1 className="text-lg font-semibold">Sala indisponível</h1>
          <p className="text-sm text-[#9ca3af]">
            {roomError ?? 'Não foi possível localizar esta simulação.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/preparacao')}
            className="rounded-lg bg-[#f3f4f6] px-4 py-2 text-sm font-semibold text-[#0f1012] hover:bg-white cursor-pointer"
          >
            Voltar à preparação
          </button>
        </div>
      </div>
    );
  }

  const isFinished = interview.status !== 'em_andamento';

  return (
    <div className="call-room flex h-dvh flex-col overflow-hidden bg-[#111214] text-[#f3f4f6]">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 border-b border-[#22252b] bg-[#111214] px-5 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center rounded-md border border-[#2b2f38] bg-[#181a1f] px-2.5 py-1 text-xs font-medium text-[#e5e7eb] shrink-0">
            EntrevistAI
          </span>
          <h1 className="truncate text-sm font-medium text-[#d1d5db]">
            {interview.empresa_vaga}
          </h1>
          {currentTurn && (
            <span className="hidden sm:inline-block rounded-md border border-[#262930] bg-[#16181c] px-2.5 py-0.5 font-mono text-[11px] text-[#9ca3af]">
              Turno {currentTurn.ordem} · {STAGE_LABELS[currentTurn.etapa] ?? currentTurn.etapa}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="rounded-md border border-[#262930] bg-[#16181c] px-2.5 py-1 font-mono text-xs text-[#e5e7eb]">
            {formatClock(elapsedSec)}
          </span>
          {demoMode && (
            <span className="hidden md:inline-block text-[11px] text-[#6b7280]">Modo local</span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 min-h-0 overflow-hidden p-4 gap-4">
        <div className="relative flex flex-1 flex-col min-w-0 gap-3">
          {isFinished && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2b2f38] bg-[#16181c] px-4 py-3 text-sm">
              <div>
                <p className="font-semibold text-[#f3f4f6]">Entrevista finalizada</p>
                <p className="text-xs text-[#9ca3af]">
                  Veja sua precisão geral e as sugestões de resposta no relatório.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {hasAnsweredTurns && (
                  <button
                    type="button"
                    onClick={() => void handleFinishAndEvaluate()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] transition hover:bg-white cursor-pointer"
                  >
                    <Crown size={14} />
                    Ver relatório
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/historico')}
                  className="rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-3 py-2 text-xs font-medium text-[#e5e7eb] hover:bg-[#23272e] cursor-pointer"
                >
                  Histórico
                </button>
              </div>
            </div>
          )}

          <div className="call-stage flex-1 min-h-0">
            {/* Tile Entrevistador */}
            <section className={cn('recruiter-tile', tts.isSpeaking && 'is-speaking')}>
              <InterviewerAvatar
                personaId={interviewer.id}
                speech={tts.avatarSpeech}
                expression={currentTurn?.expressao_ia ?? 'neutro'}
                listening={isListeningOrRecording}
              />
              <div className="call-state">
                {tts.isSpeaking ? (
                  <span className="voice-meter" aria-hidden="true"><i /><i /><i /></span>
                ) : <span className="state-dot" />}
                {tts.isSpeaking ? 'Falando' : EXPRESSION_LABELS[currentTurn?.expressao_ia ?? 'neutro']}
              </div>
              <div className="participant-name">
                <strong>{interviewer.nome}</strong>
                <span>{interviewer.titulo} · IA</span>
              </div>
            </section>

            {/* Tile Candidato */}
            <section className="self-view relative flex items-center justify-center overflow-hidden rounded-xl border border-[#24272f] bg-[#181a1f]">
              {media.stream && media.cameraEnabled ? (
                <video
                  ref={attachVideo}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#9ca3af]">
                  {profile?.avatar_url || user?.image ? (
                    <img
                      src={profile?.avatar_url || user?.image || ''}
                      alt={user?.name ?? 'Você'}
                      className="h-16 w-16 rounded-full object-cover border border-[#343842]"
                    />
                  ) : (
                    <div className="grid h-16 w-16 place-items-center rounded-full bg-[#24272f] text-lg font-semibold text-[#e5e7eb]">
                      {(user?.name ?? 'C').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className="text-xs text-[#6b7280]">Câmera desligada</span>
                </div>
              )}

              {isListeningOrRecording && (
                <div className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-rose-600/95 px-3 py-1 font-mono text-xs font-medium text-white shadow">
                  <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                  {speechRec.isListening
                    ? 'Ouvindo...'
                    : `Gravando ${formatClock(recorder.recordingSec)}`}
                </div>
              )}

              <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-md bg-black/55 px-2.5 py-1 text-xs font-medium text-[#e5e7eb] backdrop-blur">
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
            <div className="mx-auto w-full max-w-3xl rounded-xl border border-[#262930] bg-[#16181c]/95 px-5 py-3 shadow-lg flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#9ca3af] mb-0.5">
                  {interviewer.nome}
                </p>
                <p className="text-sm leading-relaxed text-[#f3f4f6]">{currentTurn.pergunta_ia}</p>
              </div>
              {tts.supported && (
                <button
                  type="button"
                  onClick={() =>
                    speakTts(currentTurn.pergunta_ia, interviewer.id, 0, {
                      useServerTts: true,
                      interviewId: interview.id,
                    })
                  }
                  className={cn(
                    'shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition',
                    tts.autoplayBlocked
                      ? 'border-[#f3f4f6] bg-[#f3f4f6] text-[#0f1012] hover:bg-white'
                      : 'border-[#2b2f38] bg-[#1c1f24] text-[#e5e7eb] hover:bg-[#23272e]',
                  )}
                >
                  {tts.autoplayBlocked ? 'Ouvir voz' : 'Repetir voz'}
                </button>
              )}
            </div>
          )}

          {speechRec.isListening && (
            <div className="mx-auto w-full max-w-3xl rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-100">
              <strong className="text-emerald-300">Você:</strong>{' '}
              {speechRec.fullTranscript || 'Pode começar a falar...'}
            </div>
          )}

          {(actionError ||
            recorder.recorderError ||
            speechRec.recognitionError ||
            tts.ttsError ||
            processingStep) && (
            <div
              className={cn(
                'mx-auto w-full max-w-3xl rounded-lg border px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2',
                processingStep
                  ? 'border-[#2b2f38] bg-[#16181c] text-[#d1d5db]'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-200',
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                {processingStep && <Loader2 size={14} className="animate-spin shrink-0" />}
                <span>
                  {processingStep ??
                    actionError?.message ??
                    speechRec.recognitionError ??
                    recorder.recorderError ??
                    tts.ttsError}
                </span>
              </div>
              {!processingStep && actionError?.code && (
                <Link
                  to={`/suporte?erro=${encodeURIComponent(actionError.code)}`}
                  className="shrink-0 font-mono text-[11px] underline text-rose-200 hover:text-white"
                >
                  {actionError.code} · Ajuda
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Painel Lateral (Desktop fixo + Mobile Drawer) */}
        {sidePanelOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={() => setSidePanelOpen(false)}
            aria-hidden="true"
          />
        )}
        {sidePanelOpen && (
          <aside className="fixed inset-y-0 right-0 z-50 flex w-80 max-w-[90vw] flex-col border-l border-[#262930] bg-[#16181c] shadow-2xl lg:static lg:z-auto lg:w-80 xl:w-96 lg:rounded-xl lg:border overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#22252b] px-4 py-3">
              <h2 className="text-sm font-semibold text-[#f3f4f6]">Transcrição e dicas</h2>
              <button
                type="button"
                onClick={() => setSidePanelOpen(false)}
                aria-label="Fechar painel lateral"
                className="rounded-lg p-1 text-[#9ca3af] hover:bg-[#1c1f24] hover:text-[#f3f4f6] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {hintOpen && (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Lightbulb size={14} />
                      Dica rápida
                    </span>
                    {activeHint?.alerta_pegadinha && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] text-rose-200">
                        <AlertTriangle size={11} />
                        Pergunta de pressão
                      </span>
                    )}
                  </div>

                  {loadingHint ? (
                    <p className="text-xs text-[#d1d5db]">Analisando intenção da pergunta...</p>
                  ) : activeHint ? (
                    <div className="space-y-2 text-xs text-[#d1d5db]">
                      <p>
                        <strong className="text-[#f3f4f6]">Intenção:</strong>{' '}
                        {activeHint.intencao_recrutador}
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {activeHint.estrutura_sugerida.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                      <p className="text-[11px] text-emerald-300">
                        <strong>Gancho do currículo:</strong> {activeHint.gancho_do_curriculo}
                      </p>
                      <p className="text-[11px] text-rose-300">
                        <strong>Evite:</strong> {activeHint.evite}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#d1d5db]">
                      {currentTurn?.dica_interna ??
                        'Estruture sua resposta em Situação, Tarefa, Ação e Resultado.'}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-3">
                {turns.map((turn) => (
                  <div
                    key={turn.id}
                    className="rounded-xl border border-[#24272f] bg-[#111214] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] text-[#6b7280]">
                      <span className="font-medium text-[#d1d5db]">
                        Turno {turn.ordem} · {interviewer.nome}
                      </span>
                      <span>{STAGE_LABELS[turn.etapa] ?? turn.etapa}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#e5e7eb]">{turn.pergunta_ia}</p>
                    {turn.resposta_usuario && (
                      <p className="border-t border-[#22252b] pt-2 text-xs text-[#9ca3af]">
                        <strong className="text-[#d1d5db]">Você:</strong> {turn.resposta_usuario}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleTextSubmit}
              className="border-t border-[#22252b] p-3.5 space-y-2 bg-[#111214]/60"
            >
              <textarea
                rows={3}
                disabled={isFinished || Boolean(processingStep)}
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder="Digite sua resposta ou use o botão Falar resposta abaixo..."
                className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-2 text-xs text-[#f3f4f6] outline-none focus:border-[#9ca3af] resize-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isFinished || !draftAnswer.trim() || Boolean(processingStep)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#f3f4f6] px-3 py-2 text-xs font-semibold text-[#0f1012] transition hover:bg-white disabled:opacity-45 cursor-pointer"
              >
                <Send size={13} />
                Enviar resposta
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* Bottom Meet Controls */}
      <footer className="border-t border-[#22252b] bg-[#111214] px-5 py-3.5">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {speechRec.supported && (
            <button
              type="button"
              disabled={isListeningOrRecording}
              onClick={() =>
                setVoiceInputMode((prev) => (prev === 'browser' ? 'cloud' : 'browser'))
              }
              title="Alternar reconhecimento de voz (Navegador ao vivo ou Nuvem)"
              className="hidden sm:inline-flex h-10 items-center rounded-full border border-[#2d313a] bg-[#1c1f24] px-3 text-[11px] font-medium text-[#d1d5db] hover:border-[#3a404c] disabled:opacity-45 cursor-pointer"
            >
              {voiceInputMode === 'browser' ? 'Voz: Navegador' : 'Voz: Nuvem'}
            </button>
          )}

          <button
            type="button"
            disabled={isFinished || Boolean(processingStep)}
            onClick={() => void handleToggleVoiceRecord()}
            aria-label={isListeningOrRecording ? 'Parar e enviar fala' : 'Falar resposta'}
            className={cn(
              'inline-flex h-11 items-center gap-2 rounded-full px-5 text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-45',
              isListeningOrRecording
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-[#f3f4f6] text-[#0f1012] hover:bg-white',
            )}
          >
            {isListeningOrRecording ? (
              <>
                <Square size={14} fill="currentColor" />
                <span>
                  {speechRec.isListening
                    ? 'Enviar fala'
                    : `Enviar fala (${formatClock(recorder.recordingSec)})`}
                </span>
              </>
            ) : (
              <>
                <Mic size={16} />
                <span>Falar resposta</span>
              </>
            )}
          </button>

          {isListeningOrRecording && (
            <button
              type="button"
              onClick={() => {
                if (speechRec.isListening) {
                  speechRec.stopListening();
                  speechRec.resetTranscript();
                } else {
                  recorder.cancelRecording();
                }
              }}
              aria-label="Cancelar fala"
              className="grid h-11 w-11 place-items-center rounded-full border border-[#2d313a] bg-[#1c1f24] text-[#e5e7eb] hover:bg-[#252932] cursor-pointer"
            >
              <X size={17} />
            </button>
          )}

          <button
            type="button"
            onClick={media.toggleMic}
            aria-label={media.micEnabled ? 'Silenciar microfone' : 'Ativar microfone'}
            className={cn(
              'grid h-11 w-11 place-items-center rounded-full border transition cursor-pointer',
              media.micEnabled
                ? 'border-[#2d313a] bg-[#1c1f24] text-[#f3f4f6] hover:bg-[#252932]'
                : 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500',
            )}
          >
            {media.micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
          </button>

          <button
            type="button"
            onClick={media.toggleCamera}
            aria-label={media.cameraEnabled ? 'Desligar câmera' : 'Ligar câmera'}
            className={cn(
              'grid h-11 w-11 place-items-center rounded-full border transition cursor-pointer',
              media.cameraEnabled
                ? 'border-[#2d313a] bg-[#1c1f24] text-[#f3f4f6] hover:bg-[#252932]'
                : 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500',
            )}
          >
            {media.cameraEnabled ? <Camera size={18} /> : <CameraOff size={18} />}
          </button>

          <div className="flex items-center gap-2 rounded-full border border-[#262930] bg-[#16181c] pr-2.5">
            <button
              type="button"
              onClick={tts.toggleEnabled}
              aria-label={
                tts.enabled ? 'Desativar voz do entrevistador' : 'Ativar voz do entrevistador'
              }
              className={cn(
                'grid h-11 w-11 place-items-center rounded-full border transition cursor-pointer',
                tts.enabled
                  ? 'border-[#2d313a] bg-[#1c1f24] text-[#f3f4f6] hover:bg-[#252932]'
                  : 'border-[#262930] bg-[#16181c] text-[#6b7280]',
              )}
            >
              {tts.enabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(tts.volume * 100)}
              onChange={(e) => tts.setVolume(Number(e.target.value) / 100)}
              aria-label="Volume da voz do entrevistador"
              title={`Volume: ${Math.round(tts.volume * 100)}%`}
              className="hidden sm:block w-20 accent-[#f3f4f6] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => setCaptionsOn((prev) => !prev)}
            aria-label={captionsOn ? 'Ocultar legendas' : 'Mostrar legendas'}
            className={cn(
              'grid h-11 w-11 place-items-center rounded-full border transition cursor-pointer',
              captionsOn
                ? 'border-[#f3f4f6]/40 bg-[#23272e] text-[#f3f4f6]'
                : 'border-[#2d313a] bg-[#1c1f24] text-[#9ca3af] hover:bg-[#252932]',
            )}
          >
            <Captions size={18} />
          </button>

          <button
            type="button"
            disabled={isFinished}
            onClick={() => void handleRequestHint()}
            aria-label="Pedir dica rápida"
            className={cn(
              'grid h-11 w-11 place-items-center rounded-full border transition cursor-pointer disabled:opacity-45',
              hintOpen
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-[#2d313a] bg-[#1c1f24] text-[#9ca3af] hover:bg-[#252932]',
            )}
          >
            <Lightbulb size={18} />
          </button>

          <button
            type="button"
            onClick={() => setSidePanelOpen((prev) => !prev)}
            aria-label="Alternar painel de transcrição"
            className={cn(
              'grid h-11 w-11 place-items-center rounded-full border transition cursor-pointer',
              sidePanelOpen
                ? 'border-[#f3f4f6]/40 bg-[#23272e] text-[#f3f4f6]'
                : 'border-[#2d313a] bg-[#1c1f24] text-[#9ca3af] hover:bg-[#252932]',
            )}
          >
            <MessageSquareText size={18} />
          </button>

          <button
            type="button"
            onClick={() => setConfirmExitOpen(true)}
            aria-label="Encerrar chamada"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-500 cursor-pointer"
          >
            <PhoneOff size={17} />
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
          <div
            ref={exitDialogRef}
            className="w-full max-w-md rounded-xl border border-[#262930] bg-[#16181c] p-6 shadow-2xl space-y-4"
          >
            <h2 id="exit-dialog-title" className="text-lg font-semibold text-[#f3f4f6]">
              Encerrar simulação?
            </h2>
            <p className="text-sm text-[#9ca3af]">
              {hasAnsweredTurns
                ? 'Você já respondeu perguntas nesta sessão. Pode gerar o relatório agora ou sair para o histórico.'
                : 'Você ainda não respondeu nenhuma pergunta. Deseja encerrar a chamada e voltar para o histórico?'}
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-4 py-2 text-xs font-medium text-[#e5e7eb] hover:bg-[#252932] cursor-pointer"
              >
                Continuar na sala
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmExit()}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                Apenas sair
              </button>
              {hasAnsweredTurns && (
                <button
                  type="button"
                  onClick={() => void handleFinishAndEvaluate()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] hover:bg-white cursor-pointer"
                >
                  <Crown size={14} />
                  Ver relatório
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default InterviewRoomPage;
