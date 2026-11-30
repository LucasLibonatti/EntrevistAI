export type AvatarSpeech =
  | { kind: 'audio'; audio: HTMLAudioElement; blob: Blob; text: string }
  | { kind: 'native'; text: string; charIndex: number; boundaryTime: number };

// Native system voices expose text boundaries instead of PCM samples.
export function estimatedViseme(character: string): string {
  const letter = character.normalize('NFD').toLowerCase()[0];
  if ('bmp'.includes(letter) && letter) return 'viseme_PP';
  if (letter === 'f' || letter === 'v') return 'viseme_FF';
  if (letter === 'u') return 'viseme_U';
  if (letter === 'o') return 'viseme_O';
  if (letter === 'i') return 'viseme_I';
  if (letter === 'e') return 'viseme_E';
  if (letter === 'a') return 'viseme_aa';
  return letter && /[a-z]/.test(letter) ? 'viseme_DD' : 'viseme_sil';
}
