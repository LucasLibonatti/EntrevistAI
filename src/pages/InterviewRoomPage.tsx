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
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { InterviewerAvatar } from '../components/InterviewerAvatar';
import { useAuth } from '../context/authContext';
import { useToast } from '../context/toastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useMediaPreview } from '../hooks/useMediaPreview';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import {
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
  const [actionError, setActionError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const exitDialogRef = useRef<HTMLDivElement | null>(null);
  const turnStartTimeRef = useRef<number>(0);
  const spokenTurnIdRef = useRef<string | null>(null);

  useFocusTrap(confirmExitOpen, exitDialogRef, () => setConfirmExitOpen(false));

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
    spokenTurnIdRef.current = currentTurn.id;

    const timer = window.setTimeout(() => {
      speakTts(currentTurn.pergunta_ia, interviewer.id, 0, {
        useServerTts: true,
        interviewId: interview?.id,
      });
    }, 120);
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

        setTurns((prev) => {
          const updated = prev.map((t) =>
            t.id === res.answeredTurn.id ? res.answeredTurn : t,
          );
          if (res.nextTurn) {
            const nextWithHint: InterviewTurn = {
              ...res.nextTurn,
              dica_interna: res.replyMeta.dica_interna,
            };
            spokenTurnIdRef.current = nextWithHint.id;
            speakTts(
              nextWithHint.pergunta_ia,
              interviewer.id,
              res.replyMeta.pausa_antes_seg,
              { useServerTts: true, interviewId: interview.id },
            );
            return [...updated, nextWithHint];
          }
          return updated;
        });

        setInterview((prev) =>
          prev ? { ...prev, status: res.interviewStatus } : prev,
        );
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Erro ao processar sua resposta.',
        );
      } finally {
        setProcessingStep(null);
      }
    },
    [demoMode, hintUsedThisTurn, interview, interviewer, speakTts, stopSpeaking],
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
            'Seu navegador bloqueou a voz ao vivo. Trocado para STT: Nuvem (Whisper).',
          );
          void recorder.startRecording(media.stream);
        });
        return;
      }

      const transcript = speechRec.stopListening();
      if (!transcript) {
        setActionError(
          'Não detectei fala. Tente falar mais perto do microfone ou troque para STT: Nuvem.',
        );
        return;
      }
      await sendAnswer(transcript);
      return;
    }

    if (demoMode) {
      setActionError(
        'Você está no Modo Local. Crie ou entre na sua conta Neon para transcrever áudio com o Groq Whisper, ou envie sua resposta por texto.',
      );
      return;
    }

    if (!recorder.isRecording) {
      stopSpeaking();
      await recorder.startRecording(media.stream);
      return;
    }

    const audioBlob = await recorder.stopRecording();
    if (!audioBlob || audioBlob.size === 0) {
      setActionError('Nenhum áudio capturado. Tente falar mais perto do microfone.');
      return;
    }

    if (demoMode) {
      setActionError(
        'No Modo Local sem servidor, use "Voz ao vivo" (Chrome/Edge) ou digite sua resposta.',
      );
      return;
    }

    setProcessingStep('Transcrevendo sua fala na nuvem...');
    try {
      const stt = await transcribeAudio(audioBlob, interview.id);
      if (!stt.text) {
        setActionError(
          'Não detectei fala clara no áudio. Tente gravar novamente ou envie por texto.',
        );
        setProcessingStep(null);
        return;
      }
      await sendAnswer(stt.text);
    } catch (err) {
      setProcessingStep(null);
      setActionError(
        err instanceof Error ? err.message : 'Falha na transcrição de áudio.',
      );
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
      setActionError(err instanceof Error ? err.message : 'Erro ao buscar dica rápida.');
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
    setProcessingStep('Gerando análise pós-jogo estilo Chess.com...');

    try {
      if (demoMode) {
        evaluateDemoInterview(interview.id, elapsedSec);
      } else {
        await evaluateInterview(interview.id, elapsedSec);
      }
      toast.success('Relatório pós-jogo gerado!');
      navigate(`/relatorio/${interview.id}`);
    } catch (err) {
      setProcessingStep(null);
      const msg = err instanceof Error ? err.message : 'Erro ao gerar relatório.';
      setActionError(msg);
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

  const isFinished = interview.status !== 'em_andamento';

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
              Turno {currentTurn.ordem} · {STAGE_LABELS[currentTurn.etapa] ?? currentTurn.etapa}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-xs text-zinc-300">
            {formatClock(elapsedSec)}
          </span>
          <span className="hidden md:inline-block text-[11px] text-zinc-500">
            {demoMode
              ? 'Sessão Local'
              : tts.activeProvider === 'edge'
                ? 'Voz: Edge Neural'
                : 'Neon + Voz'}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 min-h-0 overflow-hidden p-4 gap-4">
        <div className="relative flex flex-1 flex-col min-w-0 gap-3">
          {isFinished && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm">
              <div>
                <p className="font-bold text-emerald-200">Entrevista finalizada!</p>
                <p className="text-xs text-emerald-200/80">
                  Confira seu Score de Precisão e a Melhor Jogada Sugerida no relatório Chess.com.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {hasAnsweredTurns && (
                  <button
                    type="button"
                    onClick={() => void handleFinishAndEvaluate()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
                  >
                    <Crown size={14} />
                    Ver Relatório Chess.com
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/historico')}
                  className="rounded-xl border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-200 cursor-pointer"
                >
                  Histórico
                </button>
              </div>
            </div>
          )}

          <div className="grid flex-1 min-h-0 gap-4 md:grid-cols-2">
            {/* Tile Entrevistador */}
            <section className="relative flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-950 p-6">
              <div className="absolute top-4 left-4 flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950/80 px-3 py-1 text-xs text-zinc-300">
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    tts.isSpeaking
                      ? 'bg-emerald-400 animate-pulse'
                      : tts.isWaitingPause
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-zinc-500',
                  )}
                />
                <span>
                  {tts.isWaitingPause
                    ? 'Silêncio estratégico...'
                    : EXPRESSION_LABELS[currentTurn?.expressao_ia ?? 'neutro']}
                </span>
              </div>

              <InterviewerAvatar
                personaId={interviewer.id}
                expression={currentTurn?.expressao_ia ?? 'neutro'}
                isSpeaking={tts.isSpeaking}
                isWaitingPause={tts.isWaitingPause}
                speechPulse={tts.speechPulse}
              />

              <div className="mt-3 text-center space-y-1">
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

              {isListeningOrRecording && (
                <div className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-rose-600/90 px-3 py-1 text-xs font-bold text-white shadow">
                  <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                  {speechRec.isListening
                    ? 'Ouvindo ao vivo...'
                    : `Gravando ${formatClock(recorder.recordingSec)}`}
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
            <div className="mx-auto w-full max-w-3xl rounded-2xl border border-zinc-800 bg-zinc-900/95 px-5 py-3 shadow-lg flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-0.5">
                  {interviewer.nome}
                </p>
                <p className="text-sm leading-relaxed text-zinc-100">{currentTurn.pergunta_ia}</p>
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
                    'shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition',
                    tts.autoplayBlocked
                      ? 'border-emerald-500 bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700',
                  )}
                >
                  {tts.autoplayBlocked ? 'Ouvir voz' : 'Repetir voz'}
                </button>
              )}
            </div>
          )}

          {speechRec.isListening && (
            <div className="mx-auto w-full max-w-3xl rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-100">
              <strong className="text-emerald-300">Você (ao vivo):</strong>{' '}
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
                'mx-auto w-full max-w-3xl rounded-xl border px-4 py-2 text-xs flex items-center gap-2',
                processingStep
                  ? 'border-sky-500/30 bg-sky-500/10 text-sky-200'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-200',
              )}
            >
              {processingStep && <Loader2 size={14} className="animate-spin shrink-0" />}
              <span>
                {processingStep ??
                  actionError ??
                  speechRec.recognitionError ??
                  recorder.recorderError ??
                  tts.ttsError}
              </span>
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
          <aside className="fixed inset-y-0 right-0 z-50 flex w-80 max-w-[90vw] flex-col border-l border-zinc-800 bg-zinc-900 shadow-2xl lg:static lg:z-auto lg:w-80 xl:w-96 lg:rounded-3xl lg:border lg:bg-zinc-900/60 overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <h2 className="text-sm font-bold text-zinc-200">Transcrição & Coach</h2>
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
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Lightbulb size={14} />
                      Coach Tático
                    </span>
                    {activeHint?.alerta_pegadinha && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] text-rose-200">
                        <AlertTriangle size={11} />
                        Pegadinha
                      </span>
                    )}
                  </div>

                  {loadingHint ? (
                    <p className="text-xs text-amber-100/80">Analisando intenção da pergunta...</p>
                  ) : activeHint ? (
                    <div className="space-y-2 text-xs text-amber-100/90">
                      <p>
                        <strong>Intenção:</strong> {activeHint.intencao_recrutador}
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {activeHint.estrutura_sugerida.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                      <p className="text-[11px] text-emerald-200">
                        <strong>Gancho do CV:</strong> {activeHint.gancho_do_curriculo}
                      </p>
                      <p className="text-[11px] text-rose-200">
                        <strong>Evite:</strong> {activeHint.evite}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-100/80">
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

            <form
              onSubmit={handleTextSubmit}
              className="border-t border-zinc-800 p-3.5 space-y-2 bg-zinc-950/60"
            >
              <textarea
                rows={3}
                disabled={isFinished || Boolean(processingStep)}
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder="Digite sua resposta ou use o botão Falar resposta abaixo..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 outline-none focus:border-emerald-500 resize-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isFinished || !draftAnswer.trim() || Boolean(processingStep)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-45 cursor-pointer"
              >
                <Send size={13} />
                Enviar resposta
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* Bottom Meet Controls */}
      <footer className="border-t border-zinc-800/80 bg-zinc-950 px-5 py-3.5">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {speechRec.supported && (
            <button
              type="button"
              disabled={isListeningOrRecording}
              onClick={() =>
                setVoiceInputMode((prev) => (prev === 'browser' ? 'cloud' : 'browser'))
              }
              title="Alternar reconhecimento de voz (Navegador grátis ao vivo vs Nuvem HF/Groq)"
              className="hidden sm:inline-flex h-10 items-center rounded-full border border-zinc-800 bg-zinc-900 px-3 text-[11px] font-medium text-zinc-300 hover:border-zinc-700 disabled:opacity-45 cursor-pointer"
            >
              {voiceInputMode === 'browser' ? 'STT: Ao vivo' : 'STT: Nuvem'}
            </button>
          )}

          <button
            type="button"
            disabled={isFinished || Boolean(processingStep)}
            onClick={() => void handleToggleVoiceRecord()}
            aria-label={isListeningOrRecording ? 'Parar e enviar fala' : 'Falar resposta'}
            className={cn(
              'inline-flex h-12 items-center gap-2 rounded-full px-5 text-xs sm:text-sm font-bold transition cursor-pointer disabled:opacity-45',
              isListeningOrRecording
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400',
            )}
          >
            {isListeningOrRecording ? (
              <>
                <Square size={15} fill="currentColor" />
                <span>
                  {speechRec.isListening
                    ? 'Enviar fala'
                    : `Enviar fala (${formatClock(recorder.recordingSec)})`}
                </span>
              </>
            ) : (
              <>
                <Mic size={17} />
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
              className="grid h-12 w-12 place-items-center rounded-full border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 cursor-pointer"
            >
              <X size={18} />
            </button>
          )}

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
            {media.micEnabled ? <Mic size={19} /> : <MicOff size={19} />}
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
            {media.cameraEnabled ? <Camera size={19} /> : <CameraOff size={19} />}
          </button>

          <div className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 pr-2.5">
            <button
              type="button"
              onClick={tts.toggleEnabled}
              aria-label={tts.enabled ? 'Desativar voz do entrevistador' : 'Ativar voz do entrevistador'}
              className={cn(
                'grid h-12 w-12 place-items-center rounded-full border transition cursor-pointer',
                tts.enabled
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-500',
              )}
            >
              {tts.enabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(tts.volume * 100)}
              onChange={(e) => tts.setVolume(Number(e.target.value) / 100)}
              aria-label="Volume da voz do entrevistador"
              title={`Volume: ${Math.round(tts.volume * 100)}%`}
              className="hidden sm:block w-20 accent-emerald-500 cursor-pointer"
            />
          </div>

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
            <Captions size={19} />
          </button>

          <button
            type="button"
            disabled={isFinished}
            onClick={() => void handleRequestHint()}
            aria-label="Pedir dica rápida"
            className={cn(
              'grid h-12 w-12 place-items-center rounded-full border transition cursor-pointer disabled:opacity-45',
              hintOpen
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700',
            )}
          >
            <Lightbulb size={19} />
          </button>

          <button
            type="button"
            onClick={() => setSidePanelOpen((prev) => !prev)}
            aria-label="Alternar painel de transcrição"
            className={cn(
              'grid h-12 w-12 place-items-center rounded-full border transition cursor-pointer',
              sidePanelOpen
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700',
            )}
          >
            <MessageSquareText size={19} />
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
          <div
            ref={exitDialogRef}
            className="w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl space-y-4"
          >
            <h2 id="exit-dialog-title" className="text-lg font-bold text-zinc-100">
              Encerrar simulação?
            </h2>
            <p className="text-sm text-zinc-400">
              {hasAnsweredTurns
                ? 'Você já respondeu perguntas nesta sessão. Pode gerar agora a Análise Pós-Jogo estilo Chess.com ou apenas sair para o histórico.'
                : 'Você ainda não respondeu nenhuma pergunta. Deseja encerrar a chamada e voltar para o histórico?'}
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 cursor-pointer"
              >
                Continuar na sala
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmExit()}
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                Apenas sair
              </button>
              {hasAnsweredTurns && (
                <button
                  type="button"
                  onClick={() => void handleFinishAndEvaluate()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <Crown size={14} />
                  Ver Relatório Chess.com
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
