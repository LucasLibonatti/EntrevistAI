import { lazy, Suspense, type RefObject } from 'react';
import type { AvatarExpression, PersonaId } from '../types/interview';
import type { AvatarSpeech } from '../lib/avatarSpeech';

const RecruiterScene = lazy(() =>
  import('./RecruiterScene').catch(() => ({ default: () => <></> })),
);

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
      <img src={`/entrevistadores/${personaId}.jpg`} alt="" className="recruiter-photo" />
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
