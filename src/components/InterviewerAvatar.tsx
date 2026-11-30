import type { PersonaId } from '../types/interview';

export function InterviewerAvatar({ personaId, className = '' }: {
  personaId: PersonaId;
  className?: string;
}) {
  return <img src={`/entrevistadores/${personaId}.jpg`} alt="" className={className} />;
}
