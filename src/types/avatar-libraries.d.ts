declare module '@met4citizen/talkinghead' {
  export class TalkingHead {
    constructor(host: HTMLElement, options: Record<string, unknown>);
    audioCtx: AudioContext;
    renderer?: {
      toneMapping?: number;
      toneMappingExposure?: number;
      debug?: { checkShaderErrors?: boolean };
    };
    mtAvatar: Record<string, { realtime: number | null; needsUpdate: boolean }>;
    isSpeaking: boolean;
    showAvatar(avatar: {
      url: string;
      body: 'M' | 'F';
      baseline?: Record<string, number>;
    }): Promise<void>;
    setMood(mood: string): void;
    setValue(name: string, value: number | null, duration?: number): void;
    lookAtCamera(duration: number): void;
    dispose(): void;
  }
}

declare module '@met4citizen/headaudio/modules/headaudio.mjs' {
  export class HeadAudio extends AudioWorkletNode {
    constructor(context: AudioContext);
    onvalue: ((name: string, value: number) => void) | null;
    loadModel(url: string): Promise<void>;
    update(elapsedMs: number): void;
  }
}
