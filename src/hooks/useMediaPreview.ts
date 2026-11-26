import { useCallback, useEffect, useRef, useState } from 'react';

export interface MediaDevicesSnapshot {
  videos: MediaDeviceInfo[];
  audios: MediaDeviceInfo[];
}

export interface UseMediaPreviewOptions {
  initialVideo?: boolean;
  initialAudio?: boolean;
  autoStart?: boolean;
}

export function useMediaPreview(options: UseMediaPreviewOptions = {}) {
  const { initialVideo = true, initialAudio = true, autoStart = false } = options;

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraEnabled, setCameraEnabled] = useState(initialVideo);
  const [micEnabled, setMicEnabled] = useState(initialAudio);
  const [audioLevel, setAudioLevel] = useState(0);
  const [devices, setDevices] = useState<MediaDevicesSnapshot>({ videos: [], audios: [] });
  const [selectedVideoId, setSelectedVideoId] = useState<string>('');
  const [selectedAudioId, setSelectedAudioId] = useState<string>('');
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const cleanupAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopMedia = useCallback(() => {
    cleanupAudioMeter();
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (mountedRef.current) {
      setStream(null);
    }
  }, [cleanupAudioMeter]);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      if (!mountedRef.current) return;
      setDevices({
        videos: list.filter((d) => d.kind === 'videoinput'),
        audios: list.filter((d) => d.kind === 'audioinput'),
      });
    } catch {
      // ignore enumeration errors
    }
  }, []);

  const setupAudioMeter = useCallback(
    (mediaStream: MediaStream) => {
      cleanupAudioMeter();
      const audioTracks = mediaStream.getAudioTracks();
      if (audioTracks.length === 0) return;

      try {
        const AudioCtx = window.AudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(mediaStream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        audioCtxRef.current = ctx;

        const tick = () => {
          if (!mountedRef.current || !audioCtxRef.current) return;
          const activeAudio = streamRef.current?.getAudioTracks().some((t) => t.enabled) ?? false;
          if (!activeAudio) {
            setAudioLevel(0);
          } else {
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (const value of data) {
              sum += value;
            }
            const avg = sum / data.length;
            setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Web Audio not available
      }
    },
    [cleanupAudioMeter],
  );

  const startMedia = useCallback(
    async (videoId?: string, audioId?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionError(
          'Seu navegador não suporta captura de câmera/microfone ou está sem contexto seguro (HTTPS/localhost).',
        );
        return;
      }

      setIsInitializing(true);
      setPermissionError(null);
      stopMedia();

      const targetVideoId = videoId ?? selectedVideoId;
      const targetAudioId = audioId ?? selectedAudioId;
      const audioConstraint: boolean | MediaTrackConstraints = targetAudioId
        ? { deviceId: { exact: targetAudioId }, echoCancellation: true, noiseSuppression: true }
        : { echoCancellation: true, noiseSuppression: true };

      try {
        let mediaStream: MediaStream;
        let hasVideo = true;

        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: targetVideoId ? { deviceId: { exact: targetVideoId } } : true,
            audio: audioConstraint,
          });
        } catch {
          // Fallback: se o computador não tiver webcam ou estiver ocupada, mantém o microfone funcionando
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: audioConstraint,
          });
          hasVideo = false;
        }

        if (!mountedRef.current) {
          for (const t of mediaStream.getTracks()) t.stop();
          return;
        }

        if (!hasVideo) {
          setCameraEnabled(false);
        } else {
          for (const t of mediaStream.getVideoTracks()) {
            t.enabled = cameraEnabled;
          }
        }
        for (const t of mediaStream.getAudioTracks()) {
          t.enabled = micEnabled;
        }

        streamRef.current = mediaStream;
        setStream(mediaStream);
        setupAudioMeter(mediaStream);
        await refreshDevices();
      } catch {
        if (!mountedRef.current) return;
        setPermissionError(
          'Não foi possível acessar câmera/microfone. Verifique as permissões do navegador.',
        );
      } finally {
        if (mountedRef.current) setIsInitializing(false);
      }
    },
    [
      cameraEnabled,
      micEnabled,
      refreshDevices,
      selectedAudioId,
      selectedVideoId,
      setupAudioMeter,
      stopMedia,
    ],
  );

  const toggleCamera = useCallback(() => {
    setCameraEnabled((prev) => {
      const next = !prev;
      if (streamRef.current) {
        for (const t of streamRef.current.getVideoTracks()) {
          t.enabled = next;
        }
      }
      return next;
    });
  }, []);

  const toggleMic = useCallback(() => {
    setMicEnabled((prev) => {
      const next = !prev;
      if (streamRef.current) {
        for (const t of streamRef.current.getAudioTracks()) {
          t.enabled = next;
        }
      }
      if (!next) setAudioLevel(0);
      return next;
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const timer = autoStart
      ? window.setTimeout(() => {
          if (mountedRef.current) void startMedia();
        }, 0)
      : null;
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      mountedRef.current = false;
      stopMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    stream,
    cameraEnabled,
    micEnabled,
    audioLevel,
    devices,
    selectedVideoId,
    selectedAudioId,
    setSelectedVideoId,
    setSelectedAudioId,
    permissionError,
    isInitializing,
    startMedia,
    stopMedia,
    toggleCamera,
    toggleMic,
  };
}
