import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, KeyRound, Mail, Sparkles, User } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { signInWithEmail, signInWithSocial, signUpWithEmail } from '../lib/api';
import { cn } from '../lib/cn';

export function AuthPage() {
  const { user, health, refreshAuth, enterDemoMode } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [demoName, setDemoName] = useState('Lucas');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    return <Navigate to="/lobby" replace />;
  }

  const dbOnline = Boolean(health?.db);
  const googleReady = Boolean(health?.authProviders.google);
  const githubReady = Boolean(health?.authProviders.github);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!dbOnline) {
      setError('Banco Neon ainda não conectado no .env. Use o Modo Local abaixo para testar agora.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(name.trim(), email.trim(), password);
      }
      await refreshAuth();
      navigate('/lobby');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocial = async (provider: 'google' | 'github') => {
    setError(null);
    try {
      await signInWithSocial(provider);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar login social.');
    }
  };

  const handleDemoEnter = (e: FormEvent) => {
    e.preventDefault();
    enterDemoMode(demoName);
    navigate('/lobby');
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-md px-5 py-12 space-y-6">
        {!dbOnline && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm space-y-3">
            <div className="flex items-start gap-2.5 text-amber-200">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-400" />
              <div className="space-y-1">
                <p className="font-semibold">Neon PostgreSQL ainda não conectado</p>
                <p className="text-xs text-amber-200/80 leading-relaxed">
                  Para ativar contas reais, execute <code className="font-mono">db/schema.sql</code>{' '}
                  no Neon e preencha <code className="font-mono">DATABASE_URL</code> no{' '}
                  <code className="font-mono">.env</code>. Enquanto isso, teste tudo no Modo Local:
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
                className="flex-1 rounded-xl border border-amber-500/30 bg-zinc-950/70 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 cursor-pointer"
              >
                <Sparkles size={14} />
                Modo Local
              </button>
            </form>
          </div>
        )}

        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight">Acesse o EntrevistAI</h1>
            <p className="text-xs text-zinc-400">
              Salve seu currículo base e acompanhe seu histórico de simulações.
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={cn(
                'rounded-lg py-2 text-xs font-semibold transition cursor-pointer',
                mode === 'login'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200',
              )}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={cn(
                'rounded-lg py-2 text-xs font-semibold transition cursor-pointer',
                mode === 'register'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200',
              )}
            >
              Criar conta
            </button>
          </div>

          {dbOnline && (googleReady || githubReady) && (
            <>
              <div className={cn('grid gap-2.5', googleReady && githubReady ? 'grid-cols-2' : 'grid-cols-1')}>
                {googleReady && (
                  <button
                    type="button"
                    onClick={() => void handleSocial('google')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 cursor-pointer"
                  >
                    <span>Continuar com Google</span>
                  </button>
                )}
                {githubReady && (
                  <button
                    type="button"
                    onClick={() => void handleSocial('github')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 cursor-pointer"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-3.5 w-3.5 fill-current"
                    >
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
                    </svg>
                    <span>Continuar com GitHub</span>
                  </button>
                )}
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-zinc-800" />
                <span className="mx-3 text-[11px] uppercase tracking-wider text-zinc-500">
                  ou via e-mail
                </span>
                <div className="flex-grow border-t border-zinc-800" />
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-300">Nome completo</span>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-3 text-zinc-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-9 pr-3 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                  />
                </div>
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">E-mail</span>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-3 text-zinc-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-9 pr-3 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">Senha</span>
              <div className="relative">
                <KeyRound size={15} className="absolute left-3 top-3 text-zinc-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-9 pr-3 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={submitting || !dbOnline}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>
                {submitting
                  ? 'Processando...'
                  : mode === 'login'
                    ? 'Entrar na plataforma'
                    : 'Criar conta gratuita'}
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
