import { useCallback, useEffect, useRef, useState } from 'react';
import { synthesizeSpeechAudio } from '../lib/api';
import type { AvatarSpeech } from '../lib/avatarSpeech';
import type { PersonaId } from '../types/interview';

const PERSONA_VOICE_PROFILES: Record<PersonaId, { rate: number; pitch: number }> = {
  calmo: { rate: 0.94, pitch: 1.02 },
  curioso: { rate: 1.04, pitch: 1.05 },
  desafiador: { rate: 1.0, pitch: 0.92 },
  provocador: { rate: 0.96, pitch: 0.88 },
};

export type ActiveTtsProvider = 'edge' | 'browser' | null;

export interface SpeakOptions {
  useServerTts?: boolean;
  interviewId?: string;
}

const VOLUME_STORAGE_KEY = 'entrevistai_tts_volume';

function readInitialVolume(): number {
  if (typeof window === 'undefined') return 0.55;
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (!raw) return 0.55;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(1, parsed));
    }
  } catch {
    // ignore storage read error
  }
  return 0.55;
}

export function useSpeechSynthesis() {
  const browserSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [enabled, setEnabled] = useState(true);
  const [volume, setVolumeState] = useState<number>(readInitialVolume);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isWaitingPause, setIsWaitingPause] = useState(false);
  const avatarSpeech = useRef<AvatarSpeech | null>(null);
  const [activeProvider, setActiveProvider] = useState<ActiveTtsProvider>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const volumeRef = useRef(volume);
  const synthesisRequest = useRef<AbortController | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  const cleanupAudioElement = useCallback(() => {
    avatarSpeech.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onplay = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    requestSeqRef.current += 1;
    synthesisRequest.current?.abort();
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    cleanupAudioElement();
    if (browserSupported) {
      window.speechSynthesis.cancel();
    }
    if (mountedRef.current) {
      setIsWaitingPause(false);
      setIsSpeaking(false);
    }
  }, [browserSupported, cleanupAudioElement]);

  const speakWithBrowser = useCallback(
    (text: string, personaId: PersonaId) => {
      if (!browserSupported || !text.trim()) return;

      const seq = requestSeqRef.current;
      const pickBrazilianVoice = (voices: SpeechSynthesisVoice[]) =>
        voices.find(
          (v) =>
            v.lang.toLowerCase() === 'pt-br' &&
            /microsoft|francisca|antonio|maria|daniel/i.test(v.name),
        ) ??
        voices.find((v) => v.lang.toLowerCase() === 'pt-br') ??
        voices.find((v) => v.lang.toLowerCase().startsWith('pt'));

      const runUtterance = (voices: SpeechSynthesisVoice[]) => {
        if (!mountedRef.current || seq !== requestSeqRef.current) return;
        const ptVoice = pickBrazilianVoice(voices.filter((voice) => voice.localService)) ?? pickBrazilianVoice(voices);
        if (!ptVoice) {
          // Nunca falar português usando voz padrão em inglês do sistema
          setIsWaitingPause(false);
          setIsSpeaking(false);
          setTtsError(
            'Voz em português indisponível no navegador. Clique em "Repetir voz" para tentar o Edge Neural.',
          );
          return;
        }

        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'pt-BR';
        utterance.voice = ptVoice;

        const profile = PERSONA_VOICE_PROFILES[personaId] ?? PERSONA_VOICE_PROFILES.calmo;
        utterance.rate = profile.rate;
        utterance.pitch = profile.pitch;
        utterance.volume = volumeRef.current;

        utterance.onstart = () => {
          if (mountedRef.current && seq === requestSeqRef.current) {
            setTtsError(null);
            setActiveProvider('browser');
            setIsWaitingPause(false);
            setIsSpeaking(true);
            avatarSpeech.current = { kind: 'native', text, charIndex: 0, boundaryTime: performance.now() };
          }
        };
        utterance.onboundary = (event) => {
          if (mountedRef.current && seq === requestSeqRef.current && avatarSpeech.current?.kind === 'native') {
            avatarSpeech.current.charIndex = event.charIndex;
            avatarSpeech.current.boundaryTime = performance.now();
          }
        };
        utterance.onend = () => {
          if (mountedRef.current && seq === requestSeqRef.current) {
            avatarSpeech.current = null;
            setIsSpeaking(false);
          }
        };
        utterance.onerror = () => {
          if (mountedRef.current && seq === requestSeqRef.current) {
            avatarSpeech.current = null;
            setIsWaitingPause(false);
            setIsSpeaking(false);
          }
        };

        window.speechSynthesis.speak(utterance);
      };

      const initialVoices = window.speechSynthesis.getVoices();
      if (initialVoices.length > 0) {
        runUtterance(initialVoices);
        return;
      }

      let spoken = false;
      const onChanged = () => {
        if (spoken) return;
        const loaded = window.speechSynthesis.getVoices();
        if (loaded.length > 0) {
          spoken = true;
          window.speechSynthesis.removeEventListener('voiceschanged', onChanged);
          runUtterance(loaded);
        }
      };
      window.speechSynthesis.addEventListener('voiceschanged', onChanged);
      window.setTimeout(() => {
        if (!spoken) {
          spoken = true;
          window.speechSynthesis.removeEventListener('voiceschanged', onChanged);
          runUtterance(window.speechSynthesis.getVoices());
        }
      }, 450);
    },
    [browserSupported],
  );

  const speakNow = useCallback(
    async (text: string, personaId: PersonaId, options?: SpeakOptions) => {
      const seq = requestSeqRef.current;
      if (!text.trim()) return;
      setTtsError(null);

      if (options?.useServerTts !== false) {
        const controller = new AbortController();
        synthesisRequest.current = controller;
        const localVoiceReady = browserSupported && window.speechSynthesis.getVoices()
          .some((voice) => voice.localService && voice.lang.toLowerCase() === 'pt-br');
        const timeout = localVoiceReady
          ? window.setTimeout(() => controller.abort(), 2200)
          : undefined;
        try {
          const { blob } = await synthesizeSpeechAudio(
            text,
            personaId,
            options?.interviewId,
            controller.signal,
          );
          if (!mountedRef.current || requestSeqRef.current !== seq) return;

          cleanupAudioElement();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.volume = volumeRef.current;
          audioUrlRef.current = url;
          audioRef.current = audio;

          audio.onplay = () => {
            if (!mountedRef.current || requestSeqRef.current !== seq) return;
            setAutoplayBlocked(false);
            setTtsError(null);
            setActiveProvider('edge');
            setIsWaitingPause(false);
            setIsSpeaking(true);
            avatarSpeech.current = { kind: 'audio', audio, blob, text };
          };

          audio.onended = () => {
            cleanupAudioElement();
            if (mountedRef.current) setIsSpeaking(false);
          };

          audio.onerror = () => {
            cleanupAudioElement();
            if (mountedRef.current) {
              setIsSpeaking(false);
              speakWithBrowser(text, personaId);
            }
          };

          try {
            await audio.play();
            return;
          } catch (playErr) {
            if (playErr instanceof Error && playErr.name === 'NotAllowedError') {
              if (mountedRef.current) {
                setAutoplayBlocked(true);
                setIsWaitingPause(false);
                setIsSpeaking(false);
              }
              return;
            }
            throw playErr;
          }
        } catch (err) {
          if (!mountedRef.current || requestSeqRef.current !== seq) return;
          if (!controller.signal.aborted) console.warn('[EntrevistAI TTS]', err);
        } finally {
          window.clearTimeout(timeout);
          if (synthesisRequest.current === controller) synthesisRequest.current = null;
        }
      }

      speakWithBrowser(text, personaId);
    },
    [browserSupported, cleanupAudioElement, speakWithBrowser],
  );

  const speak = useCallback(
    (text: string, personaId: PersonaId, delaySec = 0, options?: SpeakOptions) => {
      stopSpeaking();
      if (!enabled || !text.trim()) return;

      const safeDelayMs = Math.max(0, Math.min(10, delaySec)) * 1000;
      if (safeDelayMs > 0) {
        setIsWaitingPause(true);
        pauseTimerRef.current = window.setTimeout(() => {
          pauseTimerRef.current = null;
          if (mountedRef.current) {
            void speakNow(text, personaId, options);
          }
        }, safeDelayMs);
      } else {
        void speakNow(text, personaId, options);
      }
    },
    [enabled, speakNow, stopSpeaking],
  );

  const toggleEnabled = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      if (!next) stopSpeaking();
      return next;
    });
  }, [stopSpeaking]);

  const setVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage write error
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
      synthesisRequest.current?.abort();
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
      }
      cleanupAudioElement();
      if (browserSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [browserSupported, cleanupAudioElement]);

  return {
    supported: true,
    enabled,
    volume,
    isSpeaking,
    isWaitingPause,
    avatarSpeech,
    activeProvider,
    autoplayBlocked,
    ttsError,
    toggleEnabled,
    setVolume,
    speak,
    stopSpeaking,
  };
}
