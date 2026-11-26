import { useCallback, useEffect, useRef, useState } from 'react';

function pickSupportedAudioMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const ownedStreamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const resolveStopRef = useRef<((blob: Blob | null) => void) | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseOwnedStream = useCallback(() => {
    if (ownedStreamRef.current) {
      for (const track of ownedStreamRef.current.getTracks()) {
        track.stop();
      }
      ownedStreamRef.current = null;
    }
  }, []);

  const startRecording = useCallback(
    async (existingStream?: MediaStream | null) => {
      setRecorderError(null);
      if (typeof MediaRecorder === 'undefined') {
        setRecorderError('Seu navegador não suporta gravação de áudio via MediaRecorder.');
        return false;
      }

      let audioStream: MediaStream;
      try {
        const existingTracks = existingStream?.getAudioTracks() ?? [];
        if (existingTracks.length > 0 && existingTracks[0].readyState === 'live') {
          existingTracks[0].enabled = true;
          audioStream = new MediaStream([existingTracks[0]]);
        } else {
          const micOnly = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
          });
          ownedStreamRef.current = micOnly;
          audioStream = micOnly;
        }
      } catch {
        setRecorderError('Não foi possível acessar o microfone para gravar áudio.');
        return false;
      }

      try {
        chunksRef.current = [];
        const mimeType = pickSupportedAudioMime();
        const recorder = mimeType
          ? new MediaRecorder(audioStream, { mimeType })
          : new MediaRecorder(audioStream);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          clearTimer();
          const finalMime = recorder.mimeType || 'audio/webm';
          const blob =
            chunksRef.current.length > 0
              ? new Blob(chunksRef.current, { type: finalMime })
              : null;
          chunksRef.current = [];
          releaseOwnedStream();
          setIsRecording(false);
          setRecordingSec(0);
          const resolver = resolveStopRef.current;
          resolveStopRef.current = null;
          resolver?.(blob);
        };

        recorderRef.current = recorder;
        recorder.start(250);
        setIsRecording(true);
        setRecordingSec(0);
        timerRef.current = window.setInterval(() => {
          setRecordingSec((prev) => prev + 1);
        }, 1000);
        return true;
      } catch {
        releaseOwnedStream();
        setRecorderError('Erro ao iniciar gravação de áudio.');
        return false;
      }
    },
    [clearTimer, releaseOwnedStream],
  );

  const stopRecording = useCallback((): Promise<Blob | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      resolveStopRef.current = resolve;
      recorder.stop();
    });
  }, []);

  const cancelRecording = useCallback(() => {
    const recorder = recorderRef.current;
    chunksRef.current = [];
    if (recorder && recorder.state !== 'inactive') {
      resolveStopRef.current = null;
      recorder.stop();
    } else {
      clearTimer();
      releaseOwnedStream();
      setIsRecording(false);
      setRecordingSec(0);
    }
  }, [clearTimer, releaseOwnedStream]);

  useEffect(() => {
    return () => {
      clearTimer();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        resolveStopRef.current = null;
        recorder.stop();
      }
      releaseOwnedStream();
    };
  }, [clearTimer, releaseOwnedStream]);

  return {
    isRecording,
    recordingSec,
    recorderError,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
