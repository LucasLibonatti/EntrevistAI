import { useCallback, useEffect, useRef, useState } from 'react';

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useSpeechRecognition() {
  const supported = getSpeechRecognitionCtor() !== null;

  const [isListening, setIsListening] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [recognitionError, setRecognitionError] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const finalRef = useRef('');
  const interimRef = useRef('');
  const mountedRef = useRef(true);

  const resetTranscript = useCallback(() => {
    finalRef.current = '';
    interimRef.current = '';
    setFinalTranscript('');
    setInterimTranscript('');
    setRecognitionError(null);
  }, []);

  const stopListening = useCallback((): string => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // ignore already stopped
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    const combined = `${finalRef.current} ${interimRef.current}`.replace(/\s+/g, ' ').trim();
    return combined;
  }, []);

  const startListening = useCallback(
    (onNetworkBlocked?: () => void): boolean => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setRecognitionError(
          'Reconhecimento ao vivo indisponível neste navegador. Use o modo Voz: Nuvem.',
        );
        return false;
      }

      stopListening();
      resetTranscript();

      try {
        const rec = new Ctor();
        rec.lang = 'pt-BR';
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = (ev) => {
          if (!mountedRef.current) return;
          let nextFinal = finalRef.current;
          let nextInterim = '';

          for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
            const chunk = ev.results[i][0]?.transcript ?? '';
            if (ev.results[i].isFinal) {
              nextFinal = `${nextFinal} ${chunk}`.replace(/\s+/g, ' ').trim();
            } else {
              nextInterim = `${nextInterim} ${chunk}`.replace(/\s+/g, ' ').trim();
            }
          }

          finalRef.current = nextFinal;
          interimRef.current = nextInterim;
          setFinalTranscript(nextFinal);
          setInterimTranscript(nextInterim);
        };

        rec.onerror = (ev) => {
          if (!mountedRef.current) return;
          setIsListening(false);
          if (ev.error === 'not-allowed') {
            setRecognitionError('Permissão do microfone negada no navegador.');
          } else if (ev.error === 'network' || ev.error === 'service-not-allowed') {
            setRecognitionError(null);
            onNetworkBlocked?.();
          } else if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
            setRecognitionError(`Erro no reconhecimento de voz (${ev.error}).`);
          }
        };

        rec.onend = () => {
          if (!mountedRef.current) return;
          setIsListening(false);
        };

        recognitionRef.current = rec;
        rec.start();
        setIsListening(true);
        return true;
      } catch {
        setRecognitionError('Não foi possível iniciar o reconhecimento de voz ao vivo.');
        setIsListening(false);
        return false;
      }
    },
    [resetTranscript, stopListening],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const rec = recognitionRef.current;
      if (rec) {
        try {
          rec.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const fullTranscript = `${finalTranscript} ${interimTranscript}`.replace(/\s+/g, ' ').trim();

  return {
    supported,
    isListening,
    finalTranscript,
    interimTranscript,
    fullTranscript,
    recognitionError,
    startListening,
    stopListening,
    resetTranscript,
  };
}
