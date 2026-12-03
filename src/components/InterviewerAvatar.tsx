import { lazy, Suspense, type RefObject } from 'react';
import type { AvatarExpression, PersonaId } from '../types/interview';
import type { AvatarSpeech } from '../lib/avatarSpeech';

const RecruiterScene = lazy(() =>
  import('./RecruiterScene').catch(() => ({ default: () => <></> })),
);

const PERSONA_PHOTO: Record<PersonaId, string> = {
  calmo: '/entrevistadores/calmo.jpg',
  curioso: '/entrevistadores/curioso.jpg',
  desafiador: '/entrevistadores/desafiador.jpg',
  provocador: '/entrevistadores/Provocador.webp',
};

export function InterviewerAvatar({
  personaId,
  speech,
  expression,
  listening,
}: {
  personaId: PersonaId;
  speech: RefObject<AvatarSpeech | null>;
  expression: AvatarExpression;
  listening: boolean;
}) {
  return (
    <>
      <img src={PERSONA_PHOTO[personaId] ?? PERSONA_PHOTO.calmo} alt="" className="recruiter-photo" />
      <Suspense fallback={null}>
        <RecruiterScene
          key={personaId}
          personaId={personaId}
          speech={speech}
          expression={expression}
          listening={listening}
        />
      </Suspense>
    </>
  );
}
