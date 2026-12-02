import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, KeyRound, Mail, User } from 'lucide-react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import {
  acceptLegalConsent,
  ApiError,
  signInWithEmail,
  signInWithSocial,
  signUpWithEmail,
} from '../lib/api';
import { cn } from '../lib/cn';

export function AuthPage() {
  const { user, health, refreshAuth, enterDemoMode } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const personaParam = searchParams.get('persona');
  const nextSetupPath = personaParam
    ? `/preparacao?persona=${encodeURIComponent(personaParam)}`
    : '/preparacao';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [demoName, setDemoName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  if (user) {
    return <Navigate to={nextSetupPath} replace />;
  }

  const dbOnline = Boolean(health?.db);
  const googleReady = Boolean(health?.authProviders.google);
  const githubReady = Boolean(health?.authProviders.github);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!dbOnline) {
      setError({
        message: 'Conta online indisponível no momento. Use o modo local acima para testar agora.',
        code: 'ENT-DB-503',
      });
      return;
    }

    if (mode === 'register' && !acceptedTerms) {
      setError({
        message:
          'Aceite os Termos de Uso, a Política de Privacidade (LGPD) e as Diretrizes para criar sua conta.',
        code: 'ENT-LGPD-400',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(name.trim(), email.trim(), password);
        await acceptLegalConsent(health?.termsVersion || '2026-11').catch(() => {});
      }
      await refreshAuth();
      navigate(nextSetupPath);
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Falha na autenticação.',
        code: err instanceof ApiError ? err.code : 'ENT-AUTH-ERR',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocial = async (provider: 'google' | 'github') => {
    setError(null);
    if (provider === 'google' && !googleReady) {
      setError({
        message:
          'Login com Google ainda precisa de GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET configurados na Vercel.',
        code: 'ENT-OAUTH-CFG',
      });
      return;
    }
    try {
      await signInWithSocial(provider);
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Não foi possível iniciar login social.',
        code: err instanceof ApiError ? err.code : 'ENT-OAUTH-ERR',
      });
    }
  };

  const handleDemoEnter = (e: FormEvent) => {
    e.preventDefault();
    enterDemoMode(demoName);
    navigate(nextSetupPath);
  };

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-md px-5 py-12 space-y-6">
        {!dbOnline && (
          <div className="rounded-xl border border-[#2b2f38] bg-[#16181c] p-4 text-sm space-y-3">
            <div className="flex items-start gap-2.5 text-[#e5e7eb]">
              <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-300" />
              <div className="space-y-1">
                <p className="font-medium">{t('Servidor sem banco configurado')}</p>
                <p className="text-xs text-[#9ca3af] leading-relaxed">
                  {t('Você pode testar o simulador agora no modo local, direto no navegador.')}
                </p>
              </div>
            </div>

            <form onSubmit={handleDemoEnter} className="flex gap-2">
              <input
                type="text"
                value={demoName}
                onChange={(e) => setDemoName(e.target.value)}
                placeholder="Seu nome"
                aria-label="Seu nome para modo local"
                className="flex-1 rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-2 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#f3f4f6] px-3.5 py-2 text-xs font-semibold text-[#0f1012] transition hover:bg-white cursor-pointer"
              >
                {t('Entrar no modo local')}
              </button>
            </form>
          </div>
        )}

        <section className="rounded-xl border border-[#262930] bg-[#16181c] p-6 sm:p-8 space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-[#f3f4f6]">
              {t('Entrar no EntrevistAI')}
            </h1>
            <p className="text-xs text-[#9ca3af]">
              {t('Guarde seu currículo padrão e acompanhe suas simulações.')}
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-lg border border-[#262930] bg-[#0f1012] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={cn(
                'rounded-md py-2 text-xs font-medium transition cursor-pointer',
                mode === 'login'
                  ? 'bg-[#1c1f24] text-[#f3f4f6]'
                  : 'text-[#9ca3af] hover:text-[#e5e7eb]',
              )}
            >
              {t('Entrar')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={cn(
                'rounded-md py-2 text-xs font-medium transition cursor-pointer',
                mode === 'register'
                  ? 'bg-[#1c1f24] text-[#f3f4f6]'
                  : 'text-[#9ca3af] hover:text-[#e5e7eb]',
              )}
            >
              {t('Criar conta')}
            </button>
          </div>

          {dbOnline && (
            <>
              <div className={cn('grid gap-2.5', githubReady ? 'grid-cols-2' : 'grid-cols-1')}>
                <button
                  type="button"
                  onClick={() => void handleSocial('google')}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-3 py-2.5 text-xs font-medium text-[#e5e7eb] transition hover:border-[#343842] hover:bg-[#23272e] cursor-pointer',
                    !googleReady && 'opacity-70',
                  )}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                  <span>{t('Continuar com Google')}</span>
                </button>
                {githubReady && (
                  <button
                    type="button"
                    onClick={() => void handleSocial('github')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-3 py-2.5 text-xs font-medium text-[#e5e7eb] transition hover:border-[#343842] hover:bg-[#23272e] cursor-pointer"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
                    </svg>
                    <span>{t('Continuar com GitHub')}</span>
                  </button>
                )}
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#22252b]" />
                <span className="mx-3 text-[11px] uppercase tracking-wider text-[#6b7280]">
                  {t('ou via e-mail')}
                </span>
                <div className="flex-grow border-t border-[#22252b]" />
              </div>
            </>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 space-y-1">
              <p>{error.message}</p>
              {error.code && (
                <div className="flex items-center justify-between pt-0.5 font-mono text-[11px] opacity-90">
                  <span>Código: {error.code}</span>
                  <Link
                    to={`/suporte?erro=${encodeURIComponent(error.code)}`}
                    className="underline hover:text-white"
                  >
                    Suporte
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#d1d5db]">{t('Nome completo')}</span>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-3 text-[#6b7280]" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full rounded-lg border border-[#262930] bg-[#0f1012] py-2.5 pl-9 pr-3 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
                  />
                </div>
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#d1d5db]">{t('E-mail')}</span>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-3 text-[#6b7280]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com"
                  className="w-full rounded-lg border border-[#262930] bg-[#0f1012] py-2.5 pl-9 pr-3 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#d1d5db]">{t('Senha')}</span>
              <div className="relative">
                <KeyRound size={15} className="absolute left-3 top-3 text-[#6b7280]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-lg border border-[#262930] bg-[#0f1012] py-2.5 pl-9 pr-3 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
                />
              </div>
            </label>

            {mode === 'register' && (
              <label className="flex items-start gap-2 rounded-lg border border-[#262930] bg-[#0f1012] p-3 text-xs text-[#9ca3af] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 rounded border-[#2b2f38] accent-[#f3f4f6]"
                />
                <span>
                  Li e aceito os{' '}
                  <Link to="/termos" target="_blank" className="underline text-[#f3f4f6]">
                    Termos de Uso
                  </Link>
                  , a{' '}
                  <Link to="/privacidade" target="_blank" className="underline text-[#f3f4f6]">
                    Privacidade (LGPD)
                  </Link>{' '}
                  e as{' '}
                  <Link to="/diretrizes" target="_blank" className="underline text-[#f3f4f6]">
                    Diretrizes
                  </Link>
                  .
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={submitting || !dbOnline}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#f3f4f6] px-4 py-3 text-sm font-semibold text-[#0f1012] transition hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>
                {submitting
                  ? t('Processando...')
                  : mode === 'login'
                    ? t('Entrar')
                    : t('Criar conta')}
              </span>
              <ArrowRight size={16} />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

export default AuthPage;
