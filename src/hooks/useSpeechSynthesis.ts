import { useCallback, useEffect, useRef, useState } from 'react';
import { synthesizeSpeechAudio } from '../lib/api';
import type { PersonaId } from '../types/interview';

const PERSONA_VOICE_PROFILES: Record<PersonaId, { rate: number; pitch: number }> = {
  calmo: { rate: 0.94, pitch: 1.02 },
  curioso: { rate: 1.04, pitch: 1.05 },
  desafiador: { rate: 1.0, pitch: 0.92 },
  provocador: { rate: 0.96, pitch: 0.88 },
};

export type ActiveTtsProvider = 'edge' | 'elevenlabs' | 'browser' | null;

export interface SpeakOptions {
  useServerTts?: boolean;
  interviewId?: string;
}

export function useSpeechSynthesis() {
  const browserSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [enabled, setEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isWaitingPause, setIsWaitingPause] = useState(false);
  const [speechPulse, setSpeechPulse] = useState(0);
  const [activeProvider, setActiveProvider] = useState<ActiveTtsProvider>(null);

  const pauseTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  const cleanupAudioElement = useCallback(() => {
    if (pulseTimerRef.current !== null) {
      window.clearInterval(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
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

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'pt-BR';

      const voices = window.speechSynthesis.getVoices();
      const ptVoice =
        voices.find((v) => v.lang.toLowerCase() === 'pt-br') ??
        voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
      if (ptVoice) utterance.voice = ptVoice;

      const profile = PERSONA_VOICE_PROFILES[personaId] ?? PERSONA_VOICE_PROFILES.calmo;
      utterance.rate = profile.rate;
      utterance.pitch = profile.pitch;

      utterance.onstart = () => {
        if (mountedRef.current) {
          setActiveProvider('browser');
          setIsWaitingPause(false);
          setIsSpeaking(true);
          setSpeechPulse((p) => p + 1);
        }
      };
      utterance.onboundary = () => {
        if (mountedRef.current) {
          setSpeechPulse((p) => p + 1);
        }
      };
      utterance.onend = () => {
        if (mountedRef.current) setIsSpeaking(false);
      };
      utterance.onerror = () => {
        if (mountedRef.current) {
          setIsWaitingPause(false);
          setIsSpeaking(false);
        }
      };

      window.speechSynthesis.speak(utterance);
    },
    [browserSupported],
  );

  const speakNow = useCallback(
    async (text: string, personaId: PersonaId, options?: SpeakOptions) => {
      const seq = requestSeqRef.current;
      if (!text.trim()) return;

      if (options?.useServerTts !== false) {
        try {
          const { blob, provider } = await synthesizeSpeechAudio(
            text,
            personaId,
            options?.interviewId,
          );
          if (!mountedRef.current || requestSeqRef.current !== seq) return;

          cleanupAudioElement();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audioUrlRef.current = url;
          audioRef.current = audio;

          audio.onplay = () => {
            if (!mountedRef.current || requestSeqRef.current !== seq) return;
            setActiveProvider(provider === 'elevenlabs' ? 'elevenlabs' : 'edge');
            setIsWaitingPause(false);
            setIsSpeaking(true);
            pulseTimerRef.current = window.setInterval(() => {
              if (mountedRef.current) setSpeechPulse((p) => p + 1);
            }, 140);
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

          await audio.play();
          return;
        } catch {
          if (!mountedRef.current || requestSeqRef.current !== seq) return;
        }
      }

      speakWithBrowser(text, personaId);
    },
    [cleanupAudioElement, speakWithBrowser],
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

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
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
    isSpeaking,
    isWaitingPause,
    speechPulse,
    activeProvider,
    toggleEnabled,
    speak,
    stopSpeaking,
  };
}
