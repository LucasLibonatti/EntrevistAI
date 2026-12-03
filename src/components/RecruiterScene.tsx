import { useEffect, useRef, useState, type RefObject } from 'react';
import { TalkingHead } from '@met4citizen/talkinghead';
import modelUrl from '@met4citizen/headaudio/dist/model-en-mixed.bin?url';
import processorUrl from '@met4citizen/headaudio/dist/headworklet.min.mjs?url';
import { estimatedViseme, type AvatarSpeech } from '../lib/avatarSpeech';
import type { AvatarExpression, PersonaId } from '../types/interview';
import type { HeadAudio } from '@met4citizen/headaudio/modules/headaudio.mjs';

interface Props {
  personaId: PersonaId;
  speech: RefObject<AvatarSpeech | null>;
  expression: AvatarExpression;
  listening: boolean;
}

const AVATAR_CONFIG: Record<PersonaId, { url: string; body: 'M' | 'F'; bg: string }> = {
  calmo: { url: '/avatars/calmo.glb', body: 'F', bg: '/entrevistadores/calmo%20fundo.webp' },
  curioso: { url: '/avatars/curioso.glb', body: 'M', bg: '/entrevistadores/fundo%20curioso.jpg' },
  desafiador: {
    url: '/avatars/desafiador.glb',
    body: 'M',
    bg: '/entrevistadores/fundo%20desafiador.jpg',
  },
  provocador: { url: '/avatars/provocador.glb', body: 'F', bg: '/entrevistadores/provocador.jpg' },
};

const AVATURN_BASELINE: Record<string, number> = {
  headRotateX: -0.05,
  eyeBlinkLeft: 0.15,
  eyeBlinkRight: 0.15,
};

// THREE.ACESFilmicToneMapping = 4
const ACES_FILMIC_TONE_MAPPING = 4;

function hasWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function RecruiterScene({ personaId, speech, expression, listening }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const instance = useRef<TalkingHead | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!host.current || !hasWebGLSupport()) return;
    let cancelled = false;
    let loading = true;
    let head: TalkingHead | undefined;
    let detector: HeadAudio | undefined;
    let source: AudioBufferSourceNode | undefined;
    let active: AvatarSpeech | null = null;
    let fallbackShape = 'viseme_sil';

    function morph(name: string, value: number | null) {
      const target = head?.mtAvatar[name];
      if (target) {
        target.realtime = value;
        target.needsUpdate = true;
      }
    }

    function stopAnalysis() {
      if (source) {
        try {
          source.stop();
        } catch {
          // source may have already finished playback
        }
        try {
          source.disconnect();
        } catch {
          // ignore disconnect race
        }
        source = undefined;
      }
    }

    async function analyze(line: Extract<AvatarSpeech, { kind: 'audio' }>) {
      if (!head || !detector) return;
      const context = head.audioCtx;
      if (context.state === 'suspended') {
        await context.resume().catch(() => {});
      }
      // The HTML audio element remains the playback clock even when Web Audio is blocked.
      if (context.state !== 'running') return;
      const buffer = await context.decodeAudioData(await line.blob.arrayBuffer());
      if (cancelled || speech.current !== line || line.audio.ended || line.audio.paused) return;
      const offset = line.audio.currentTime;
      if (offset >= buffer.duration) return;
      source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(detector);
      source.start(0, offset);
    }

    function update(dt: number) {
      if (cancelled || !head) return;
      const line = speech.current;
      if (line !== active) {
        stopAnalysis();
        active = line;
        for (const name of Object.keys(head.mtAvatar)) {
          if (name.startsWith('viseme_')) morph(name, null);
        }
        head.isSpeaking = Boolean(line);
        if (line?.kind === 'audio') {
          void analyze(line).catch(() => {
            /* Use the text timing approximation. */
          });
        }
      }
      if (!line) return;
      if (source && detector && head.audioCtx.state === 'running') {
        morph(fallbackShape, null);
        fallbackShape = 'viseme_sil';
        detector.update(dt);
        return;
      }
      const index =
        line.kind === 'native'
          ? line.charIndex + Math.floor((performance.now() - line.boundaryTime) / 70)
          : Math.floor(
              (line.text.length * line.audio.currentTime) / (line.audio.duration || Infinity),
            );
      const next = estimatedViseme(line.text[index] || ' ');
      if (next !== fallbackShape) morph(fallbackShape, null);
      fallbackShape = next;
      morph(next, next === 'viseme_sil' ? 0 : 0.62);
    }

    function dispose() {
      stopAnalysis();
      try {
        detector?.disconnect();
        detector?.port.close();
      } catch {
        // ignore worklet shutdown cleanup
      }
      if (head) {
        const context = head.audioCtx;
        head.dispose();
        if (context.state !== 'closed') void context.close().catch(() => {});
        head = undefined;
      }
      instance.current = null;
    }

    async function initialize() {
      try {
        if (cancelled || !host.current) return;
        const avatarCfg = AVATAR_CONFIG[personaId] ?? AVATAR_CONFIG.calmo;
        head = new TalkingHead(host.current, {
          // Enquadramento de webcam estilo Google Meet (plano fechado de busto)
          cameraView: 'upper',
          cameraDistance: -1.12,
          cameraY: 0.04,
          cameraRotateEnable: false,
          // Iluminacao suave de 3 pontos (Key, Fill, Rim) para remover aspecto plastico
          lightAmbientColor: 0xdbe7f5,
          lightAmbientIntensity: 0.72,
          lightDirectColor: 0xfff1e0,
          lightDirectIntensity: 1.85,
          lightDirectPhi: 0.9,
          lightDirectTheta: 1.65,
          lightSpotColor: 0xd6e6ff,
          lightSpotIntensity: 2.4,
          lightSpotPhi: 0.35,
          lightSpotTheta: 3.9,
          lightSpotDispersion: 0.95,
          modelFPS: 25,
          modelPixelRatio: Math.min(1, 1.35 / window.devicePixelRatio),
          modelMovementFactor: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.15 : 0.55,
          lipsyncModules: [],
          update,
        });

        if (head.renderer) {
          head.renderer.toneMapping = ACES_FILMIC_TONE_MAPPING;
          head.renderer.toneMappingExposure = 0.86;
          if (head.renderer.debug) {
            head.renderer.debug.checkShaderErrors = false;
          }
        }

        await head.showAvatar({
          url: avatarCfg.url,
          body: avatarCfg.body,
          baseline: AVATURN_BASELINE,
        });
        if (cancelled) return;
        instance.current = head;
        setReady(true);

        const context = head.audioCtx;
        if (context.audioWorklet) {
          await context.audioWorklet.addModule(processorUrl);
          const { HeadAudio } = await import('@met4citizen/headaudio/modules/headaudio.mjs');
          if (cancelled) return;
          detector = new HeadAudio(context);
          await detector.loadModel(modelUrl);
          if (cancelled) return;
          detector.onvalue = (name, value) => morph(name, value);
          active = null;
        }
      } catch (error) {
        console.warn('EntrevistAI: recurso 3D indisponível para esta persona, mantendo foto.', error);
        if (!instance.current) dispose();
      } finally {
        loading = false;
        if (cancelled) dispose();
      }
    }

    void Promise.resolve().then(initialize);
    return () => {
      cancelled = true;
      if (!loading) dispose();
    };
  }, [personaId, speech]);

  useEffect(() => {
    const head = instance.current;
    if (!ready || !head) return;
    head.setMood(expression === 'sorriso' ? 'happy' : 'neutral');
    head.setValue('browOuterUpLeft', expression === 'cetico' ? 0.4 : 0, 280);
    head.setValue(
      'browInnerUp',
      expression === 'surpreso' ? 0.5 : expression === 'pensativo' ? 0.18 : 0,
      280,
    );
  }, [ready, expression]);

  useEffect(() => {
    const head = instance.current;
    if (!ready || !head || !listening) return;
    head.lookAtCamera(8000);
    const nod = window.setTimeout(() => head.setValue('headRotateX', 0.06, 220), 2100);
    const settle = window.setTimeout(() => head.setValue('headRotateX', -0.05, 320), 2470);
    return () => {
      clearTimeout(nod);
      clearTimeout(settle);
      instance.current?.setValue('headRotateX', -0.05, 220);
    };
  }, [ready, listening]);

  const bgUrl = (AVATAR_CONFIG[personaId] ?? AVATAR_CONFIG.calmo).bg;

  return (
    <div
      ref={host}
      aria-hidden="true"
      className="recruiter-scene"
      data-ready={ready}
      style={{ '--recruiter-bg': `url('${bgUrl}')` } as React.CSSProperties}
    />
  );
}
