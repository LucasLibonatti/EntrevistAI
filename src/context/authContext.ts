import { createContext, useContext } from 'react';
import type {
  AuthUser,
  HealthStatus,
  InterviewerInfo,
  UserProfile,
} from '../types/interview';

export interface AuthContextValue {
  user: AuthUser | null;
  profile: UserProfile | null;
  health: HealthStatus | null;
  interviewers: InterviewerInfo[];
  loading: boolean;
  demoMode: boolean;
  refreshAuth: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  enterDemoMode: (name?: string) => void;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
