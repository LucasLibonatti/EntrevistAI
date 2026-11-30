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
  {
    activeRing: string;
    jacket: string;
    lapel: string;
    accent: string;
    skin: string;
    skinShadow: string;
    hair: string;
  }
> = {
  calmo: {
    activeRing: 'ring-2 ring-emerald-400/70 border-emerald-400/50',
    jacket: '#2f6f62',
    lapel: '#235349',
    accent: '#34d399',
    skin: '#ebc09b',
    skinShadow: '#d4a178',
    hair: '#22242a',
  },
  curioso: {
    activeRing: 'ring-2 ring-blue-400/70 border-blue-400/50',
    jacket: '#365b82',
    lapel: '#284563',
    accent: '#60a5fa',
    skin: '#e5b38a',
    skinShadow: '#cb946a',
    hair: '#1f232b',
  },
  desafiador: {
    activeRing: 'ring-2 ring-amber-400/70 border-amber-400/50',
    jacket: '#7c5c38',
    lapel: '#5e4429',
    accent: '#fbbf24',
    skin: '#dba27a',
    skinShadow: '#be835a',
    hair: '#181a1f',
  },
  provocador: {
    activeRing: 'ring-2 ring-rose-400/70 border-rose-400/50',
    jacket: '#7f2f3f',
    lapel: '#5e212d',
    accent: '#fb7185',
    skin: '#ecc098',
    skinShadow: '#d09d73',
    hair: '#15171c',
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
        return <ellipse cx="80" cy="101" rx="7.5" ry="3" fill="#461b1b" />;
      }
      if (activeLip === 1) {
        return <ellipse cx="80" cy="101" rx="10" ry="5.8" fill="#461b1b" />;
      }
      return <ellipse cx="80" cy="101" rx="6.5" ry="4.4" fill="#461b1b" />;
    }

    switch (expression) {
      case 'sorriso':
        return (
          <path
            d="M 69 98 Q 80 107 91 98"
            fill="none"
            stroke="#5b2424"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        );
      case 'cetico':
        return (
          <path
            d="M 70 101 Q 81 98 91 103"
            fill="none"
            stroke="#5b2424"
            strokeWidth="2.6"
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
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        );
      case 'surpreso':
        return <ellipse cx="80" cy="102" rx="5" ry="4.5" fill="#461b1b" />;
      default:
        return (
          <path
            d="M 71 99 Q 80 103.5 89 99"
            fill="none"
            stroke="#5b2424"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        );
    }
  };

  return (
    <div className="relative flex flex-col items-center">
      <div
        className={cn(
          'relative grid h-36 w-36 place-items-center rounded-full border border-[#343842] bg-[#1a1d23] p-1.5 transition-all duration-200',
          isSpeaking && palette.activeRing,
          isWaitingPause && 'border-[#4b5563] opacity-95',
        )}
      >
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full rounded-full"
          role="img"
          aria-label={`Avatar do entrevistador com expressão ${expression}`}
        >
          <defs>
            <radialGradient id={`studioBg-${personaId}`} cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#262a33" />
              <stop offset="100%" stopColor="#14161b" />
            </radialGradient>
          </defs>

          <rect width="160" height="160" rx="80" fill={`url(#studioBg-${personaId})`} />

          {/* Ombros e blazer estruturado */}
          <path d="M 26 160 C 31 125, 129 125, 134 160 Z" fill={palette.jacket} />
          <path d="M 65 127 L 80 156 L 95 127 Z" fill="#e5e7eb" />
          <path d="M 55 128 L 72 158 L 64 126 Z" fill={palette.lapel} />
          <path d="M 105 128 L 88 158 L 96 126 Z" fill={palette.lapel} />

          {/* Pescoço e sombra sutil */}
          <rect x="69" y="108" width="22" height="25" rx="8" fill={palette.skin} />
          <path d="M 69 111 Q 80 119 91 111 L 91 117 Q 80 124 69 117 Z" fill={palette.skinShadow} />

          {/* Cabelo de fundo */}
          <ellipse cx="80" cy="63" rx="35" ry="36" fill={palette.hair} />

          {/* Orelhas */}
          <circle cx="47" cy="78" r="6" fill={palette.skinShadow} />
          <circle cx="113" cy="78" r="6" fill={palette.skinShadow} />

          {/* Rosto */}
          <rect x="49" y="42" width="62" height="71" rx="29" fill={palette.skin} />

          {/* Cabelo frontal */}
          <path
            d="M 46 65 C 48 36, 112 36, 114 65 C 102 51, 62 51, 46 65 Z"
            fill={palette.hair}
          />

          {/* Sobrancelhas */}
          <line
            x1="59"
            y1={browLeftY}
            x2="72"
            y2={browLeftY}
            stroke={palette.hair}
            strokeWidth="3"
            strokeLinecap="round"
            transform={`rotate(${browLeftRotate} 65 ${browLeftY})`}
          />
          <line
            x1="88"
            y1={browRightY}
            x2="101"
            y2={browRightY}
            stroke={palette.hair}
            strokeWidth="3"
            strokeLinecap="round"
            transform={`rotate(${browRightRotate} 95 ${browRightY})`}
          />

          {/* Olhos */}
          <circle cx="65.5" cy="73" r={expression === 'surpreso' ? 4.1 : 3.4} fill="#16181c" />
          <circle cx="94.5" cy="73" r={expression === 'surpreso' ? 4.1 : 3.4} fill="#16181c" />
          <circle cx="66.6" cy="71.9" r="1.1" fill="#f3f4f6" />
          <circle cx="95.6" cy="71.9" r="1.1" fill="#f3f4f6" />

          {/* Óculos para O Curioso */}
          {personaId === 'curioso' && (
            <g stroke="#d1d5db" strokeWidth="1.8" fill="none" opacity="0.85">
              <rect x="55" y="65" width="20" height="15" rx="4" />
              <rect x="85" y="65" width="20" height="15" rx="4" />
              <line x1="75" y1="72" x2="85" y2="72" />
            </g>
          )}

          {/* Nariz */}
          <path
            d="M 80 75 L 78.5 85.5 L 82.5 86.5"
            fill="none"
            stroke="#c18862"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Boca / Lip-Sync */}
          {renderMouth()}
        </svg>
      </div>

      {/* Equalizador discreto */}
      <div className="mt-3 flex h-3.5 items-end gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((bar) => {
          const barHeight = isSpeaking
            ? 5 + ((activeLip * 4 + bar * 3) % 10)
            : isWaitingPause
              ? 3
              : 3;
          return (
            <span
              key={bar}
              className="w-0.5 rounded-full transition-all duration-100"
              style={{
                height: `${barHeight}px`,
                backgroundColor: isSpeaking ? palette.accent : '#343842',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
