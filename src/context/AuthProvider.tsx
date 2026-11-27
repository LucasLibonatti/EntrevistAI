import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  fetchCurrentUser,
  fetchHealth,
  fetchInterviewers,
  fetchProfile,
  signOutSession,
} from '../lib/api';
import {
  clearDemoUser,
  FALLBACK_INTERVIEWERS,
  getDemoProfile,
  getDemoUser,
  setDemoUser,
} from '../lib/demoStorage';
import type {
  AuthUser,
  HealthStatus,
  InterviewerInfo,
  UserProfile,
} from '../types/interview';
import { AuthContext } from './authContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [interviewers, setInterviewers] = useState<InterviewerInfo[]>(FALLBACK_INTERVIEWERS);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);

  const refreshProfile = useCallback(async () => {
    if (demoMode) {
      setProfile(getDemoProfile());
      return;
    }
    try {
      const nextProfile = await fetchProfile();
      setProfile(nextProfile);
    } catch {
      // ignore profile load failure when unauthenticated
    }
  }, [demoMode]);

  const loadSession = useCallback(async () => {
    try {
      const [healthRes, interviewersRes, currentUser] = await Promise.all([
        fetchHealth().catch(() => null),
        fetchInterviewers().catch(() => null),
        fetchCurrentUser().catch(() => null),
      ]);

      if (healthRes) setHealth(healthRes);
      if (interviewersRes?.interviewers?.length) {
        setInterviewers(interviewersRes.interviewers);
      }

      if (currentUser) {
        setUser(currentUser);
        setDemoMode(false);
        const loadedProfile = await fetchProfile().catch(() => null);
        setProfile(loadedProfile);
      } else {
        const localDemoUser = getDemoUser();
        if (localDemoUser) {
          setUser(localDemoUser);
          setProfile(getDemoProfile());
          setDemoMode(true);
        } else {
          setUser(null);
          setProfile(null);
          setDemoMode(false);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    await loadSession();
  }, [loadSession]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSession();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadSession]);

  const enterDemoMode = useCallback((name?: string) => {
    const demoUser = setDemoUser(name ?? 'Candidato Demo');
    setUser(demoUser);
    setProfile(getDemoProfile());
    setDemoMode(true);
  }, []);

  const logout = useCallback(async () => {
    if (demoMode) {
      clearDemoUser();
    } else {
      await signOutSession().catch(() => {});
    }
    setUser(null);
    setProfile(null);
    setDemoMode(false);
  }, [demoMode]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        health,
        interviewers,
        loading,
        demoMode,
        refreshAuth,
        refreshProfile,
        enterDemoMode,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
