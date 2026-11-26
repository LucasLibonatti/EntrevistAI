import { useCallback, useEffect, useRef, useState } from 'react';
import type { PersonaId } from '../types/interview';

const PERSONA_VOICE_PROFILES: Record<PersonaId, { rate: number; pitch: number }> = {
  calmo: { rate: 0.94, pitch: 1.02 },
  curioso: { rate: 1.04, pitch: 1.05 },
  desafiador: { rate: 1.0, pitch: 0.92 },
  provocador: { rate: 0.96, pitch: 0.88 },
};

export function useSpeechSynthesis() {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [enabled, setEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isWaitingPause, setIsWaitingPause] = useState(false);
  const [speechPulse, setSpeechPulse] = useState(0);

  const pauseTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const stopSpeaking = useCallback(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    if (supported) {
      window.speechSynthesis.cancel();
    }
    if (mountedRef.current) {
      setIsWaitingPause(false);
      setIsSpeaking(false);
    }
  }, [supported]);

  const speakNow = useCallback(
    (text: string, personaId: PersonaId) => {
      if (!supported || !text.trim()) return;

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
    [supported],
  );

  const speak = useCallback(
    (text: string, personaId: PersonaId, delaySec = 0) => {
      stopSpeaking();
      if (!enabled || !supported || !text.trim()) return;

      const safeDelayMs = Math.max(0, Math.min(10, delaySec)) * 1000;
      if (safeDelayMs > 0) {
        setIsWaitingPause(true);
        pauseTimerRef.current = window.setTimeout(() => {
          pauseTimerRef.current = null;
          if (mountedRef.current) {
            speakNow(text, personaId);
          }
        }, safeDelayMs);
      } else {
        speakNow(text, personaId);
      }
    },
    [enabled, speakNow, stopSpeaking, supported],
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
      if (supported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [supported]);

  return {
    supported,
    enabled,
    isSpeaking,
    isWaitingPause,
    speechPulse,
    toggleEnabled,
    speak,
    stopSpeaking,
  };
}
