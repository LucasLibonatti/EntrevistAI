import { useEffect, useState } from 'react';
import { cn } from '../lib/cn';
import type { AvatarExpression, PersonaId } from '../types/interview';

interface InterviewerAvatarProps {
  personaId: PersonaId;
  expression: AvatarExpression;
  isSpeaking: boolean;
  isWaitingPause: boolean;
  speechPulse: number;
}

const PERSONA_PALETTE: Record<
  PersonaId,
  { ring: string; glow: string; jacket: string; accent: string; skin: string; hair: string }
> = {
  calmo: {
    ring: 'border-emerald-400/60',
    glow: 'from-emerald-500/20 via-emerald-950/20 to-zinc-950',
    jacket: '#10b981',
    accent: '#34d399',
    skin: '#f1c29b',
    hair: '#27272a',
  },
  curioso: {
    ring: 'border-sky-400/60',
    glow: 'from-sky-500/20 via-sky-950/20 to-zinc-950',
    jacket: '#0ea5e9',
    accent: '#38bdf8',
    skin: '#e8b48a',
    hair: '#1f2937',
  },
  desafiador: {
    ring: 'border-amber-400/60',
    glow: 'from-amber-500/20 via-amber-950/20 to-zinc-950',
    jacket: '#d97706',
    accent: '#fbbf24',
    skin: '#dca37a',
    hair: '#18181b',
  },
  provocador: {
    ring: 'border-rose-400/60',
    glow: 'from-rose-500/20 via-rose-950/20 to-zinc-950',
    jacket: '#e11d48',
    accent: '#fb7185',
    skin: '#efc098',
    hair: '#111827',
  },
};

export function InterviewerAvatar({
  personaId,
  expression,
  isSpeaking,
  isWaitingPause,
  speechPulse,
}: InterviewerAvatarProps) {
  const [lipFrame, setLipFrame] = useState(0);
  const palette = PERSONA_PALETTE[personaId] ?? PERSONA_PALETTE.calmo;

  useEffect(() => {
    if (!isSpeaking) return;
    const id = window.setInterval(() => {
      setLipFrame((prev) => (prev + 1) % 3);
    }, 135);
    return () => window.clearInterval(id);
  }, [isSpeaking]);

  const activeLip = isSpeaking ? (lipFrame + speechPulse) % 3 : 0;

  const browLeftY =
    expression === 'surpreso'
      ? 55
      : expression === 'cetico'
        ? 54
        : expression === 'serio'
          ? 62
          : 58;
  const browRightY =
    expression === 'surpreso'
      ? 55
      : expression === 'cetico'
        ? 62
        : expression === 'serio'
          ? 62
          : 58;

  const browLeftRotate = expression === 'serio' ? 8 : expression === 'cetico' ? -7 : 0;
  const browRightRotate = expression === 'serio' ? -8 : expression === 'cetico' ? 7 : 0;

  const renderMouth = () => {
    if (isSpeaking) {
      if (activeLip === 0) {
        return <ellipse cx="80" cy="101" rx="8" ry="3.2" fill="#451a1a" />;
      }
      if (activeLip === 1) {
        return <ellipse cx="80" cy="101" rx="10.5" ry="6.2" fill="#451a1a" />;
      }
      return <ellipse cx="80" cy="101" rx="7" ry="4.8" fill="#451a1a" />;
    }

    switch (expression) {
      case 'sorriso':
        return (
          <path
            d="M 68 98 Q 80 109 92 98"
            fill="none"
            stroke="#5b2424"
            strokeWidth="3"
            strokeLinecap="round"
          />
        );
      case 'cetico':
        return (
          <path
            d="M 70 101 Q 81 98 92 103"
            fill="none"
            stroke="#5b2424"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        );
      case 'pensativo':
      case 'serio':
        return (
          <path
            d="M 71 101 L 89 101"
            fill="none"
            stroke="#5b2424"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        );
      case 'surpreso':
        return <ellipse cx="80" cy="102" rx="5.5" ry="5" fill="#451a1a" />;
      default:
        return (
          <path
            d="M 70 99 Q 80 104 90 99"
            fill="none"
            stroke="#5b2424"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        );
    }
  };

  return (
    <div className="relative flex flex-col items-center">
      <div
        className={cn(
          'relative grid h-40 w-40 place-items-center rounded-full border-2 bg-gradient-to-b p-2 shadow-2xl transition-transform duration-200',
          palette.ring,
          palette.glow,
          isSpeaking ? 'scale-105' : isWaitingPause ? 'scale-[0.98]' : 'scale-100',
        )}
      >
        {isSpeaking && (
          <span
            className={cn(
              'absolute -inset-2 rounded-full border opacity-60 animate-ping',
              palette.ring,
            )}
          />
        )}

        <svg
          viewBox="0 0 160 160"
          className="h-full w-full rounded-full"
          role="img"
          aria-label={`Avatar do entrevistador com expressão ${expression}`}
        >
          <rect width="160" height="160" rx="80" fill="#09090b" />

          {/* Ombros / Blazer */}
          <path d="M 28 160 C 32 126, 128 126, 132 160 Z" fill={palette.jacket} opacity="0.9" />
          <path d="M 66 128 L 80 154 L 94 128 Z" fill="#f4f4f5" />

          {/* Pescoço */}
          <rect x="69" y="108" width="22" height="26" rx="8" fill={palette.skin} />

          {/* Cabelo de fundo */}
          <ellipse cx="80" cy="64" rx="36" ry="37" fill={palette.hair} />

          {/* Orelhas */}
          <circle cx="46" cy="78" r="6.5" fill={palette.skin} />
          <circle cx="114" cy="78" r="6.5" fill={palette.skin} />

          {/* Rosto */}
          <rect x="48" y="42" width="64" height="72" rx="30" fill={palette.skin} />

          {/* Cabelo frontal */}
          <path
            d="M 46 66 C 48 36, 112 36, 114 66 C 102 52, 62 52, 46 66 Z"
            fill={palette.hair}
          />

          {/* Sobrancelhas */}
          <line
            x1="58"
            y1={browLeftY}
            x2="72"
            y2={browLeftY}
            stroke={palette.hair}
            strokeWidth="3.2"
            strokeLinecap="round"
            transform={`rotate(${browLeftRotate} 65 ${browLeftY})`}
          />
          <line
            x1="88"
            y1={browRightY}
            x2="102"
            y2={browRightY}
            stroke={palette.hair}
            strokeWidth="3.2"
            strokeLinecap="round"
            transform={`rotate(${browRightRotate} 95 ${browRightY})`}
          />

          {/* Olhos */}
          <circle cx="65" cy="73" r={expression === 'surpreso' ? 4.3 : 3.6} fill="#18181b" />
          <circle cx="95" cy="73" r={expression === 'surpreso' ? 4.3 : 3.6} fill="#18181b" />
          <circle cx="66.2" cy="71.8" r="1.2" fill="#ffffff" />
          <circle cx="96.2" cy="71.8" r="1.2" fill="#ffffff" />

          {/* Óculos para O Curioso */}
          {personaId === 'curioso' && (
            <g stroke="#e4e4e7" strokeWidth="2" fill="none" opacity="0.85">
              <rect x="55" y="65" width="20" height="15" rx="4" />
              <rect x="85" y="65" width="20" height="15" rx="4" />
              <line x1="75" y1="72" x2="85" y2="72" />
            </g>
          )}

          {/* Nariz sutil */}
          <path
            d="M 80 75 L 78 86 L 83 87"
            fill="none"
            stroke="#c58c65"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Boca / Lip-Sync */}
          {renderMouth()}
        </svg>
      </div>

      {/* Equalizador de Voz */}
      <div className="mt-3 flex h-4 items-end gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((bar) => {
          const barHeight = isSpeaking
            ? 6 + ((activeLip * 4 + bar * 3) % 11)
            : isWaitingPause
              ? 3
              : 4;
          return (
            <span
              key={bar}
              className="w-1 rounded-full transition-all duration-100"
              style={{
                height: `${barHeight}px`,
                backgroundColor: isSpeaking ? palette.accent : '#3f3f46',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
