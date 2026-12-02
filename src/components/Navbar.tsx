import { History, LifeBuoy, LogOut, Moon, Settings, Sun } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import { cn } from '../lib/cn';

const GITHUB_REPO_URL = 'https://github.com/LucasLibonatti/EntrevistAI';

export function Navbar() {
  const { user, profile, health, demoMode, logout } = useAuth();
  const { theme, locale, toggleTheme, toggleLocale, t } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const avatarSrc = profile?.avatar_url || user?.image || null;

  return (
    <header className="sticky top-0 z-30 border-b border-[#22252b] bg-[#0f1012]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-5 py-3.5">
        <Link
          to="/"
          aria-label="EntrevistAI — Ir para a página inicial"
          className="flex items-center gap-2.5 group shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
        >
          <div className="brand-mark grid h-8 w-8 place-items-center rounded-lg border border-[#2b2f38] bg-[#181a1f] text-[#f3f4f6] transition">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="5" width="13" height="14" rx="2.5" />
              <path d="M16 10l5-3v10l-5-3" />
            </svg>
          </div>
          <div className="flex items-center gap-2">
            <span className="brand-title font-semibold tracking-tight text-base text-[#f3f4f6]">
              Entrevist<em>AI</em>
            </span>
            {demoMode && (
              <span className="hidden sm:inline-flex items-center rounded-md border border-[#2b2f38] bg-[#16181c] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                {t('Modo local')}
              </span>
            )}
          </div>
        </Link>

        <nav aria-label="Navegação principal" className="flex items-center gap-1.5 sm:gap-2">
          {user && (
            <>
              <Link
                to="/preparacao"
                className={cn(
                  'inline-flex items-center rounded-lg px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]',
                  location.pathname === '/preparacao'
                    ? 'bg-[#1c1f24] text-[#f3f4f6]'
                    : 'text-zinc-300 hover:bg-[#16181c] hover:text-white',
                )}
              >
                {t('Preparação')}
              </Link>
              <Link
                to="/historico"
                aria-label={t('Abrir histórico de simulações', 'Open interview history')}
                title={t('Histórico de simulações', 'Interview history')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]',
                  location.pathname === '/historico'
                    ? 'bg-[#1c1f24] text-[#f3f4f6]'
                    : 'text-zinc-300 hover:bg-[#16181c] hover:text-white',
                )}
              >
                <History size={15} aria-hidden="true" />
                <span className="hidden md:inline">{t('Histórico')}</span>
              </Link>
            </>
          )}

          <Link
            to="/suporte"
            aria-label={t('Abrir central de suporte e ajuda', 'Open customer support')}
            title={t('Central de suporte e ajuda', 'Customer support')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]',
              location.pathname === '/suporte'
                ? 'bg-[#1c1f24] text-[#f3f4f6]'
                : 'text-zinc-300 hover:bg-[#16181c] hover:text-white',
            )}
          >
            <LifeBuoy size={15} aria-hidden="true" />
            <span className="hidden lg:inline">{t('Suporte')}</span>
          </Link>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t(
              'Abrir código-fonte do EntrevistAI no GitHub (nova aba)',
              'Open EntrevistAI source code on GitHub (new tab)',
            )}
            title={t(
              'Código-fonte no GitHub (LucasLibonatti/EntrevistAI)',
              'Source code on GitHub (LucasLibonatti/EntrevistAI)',
            )}
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#2b2f38] bg-[#16181c] text-zinc-300 transition hover:border-zinc-500 hover:bg-[#1c1f24] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
            </svg>
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark'
                ? t('Alternar para modo claro', 'Switch to light theme')
                : t('Alternar para modo escuro', 'Switch to dark theme')
            }
            title={
              theme === 'dark'
                ? t('Alternar para modo claro', 'Switch to light theme')
                : t('Alternar para modo escuro', 'Switch to dark theme')
            }
            className="grid h-8 w-8 place-items-center rounded-lg border border-[#2b2f38] bg-[#16181c] text-zinc-300 transition hover:border-zinc-500 hover:bg-[#1c1f24] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
          >
            {theme === 'dark' ? (
              <Sun size={15} aria-hidden="true" />
            ) : (
              <Moon size={15} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            aria-label={
              locale === 'pt'
                ? 'Alterar idioma da interface para Inglês (atual: Português)'
                : 'Switch interface language to Portuguese (current: English)'
            }
            title={
              locale === 'pt'
                ? 'Idioma: Português · Clique para mudar para Inglês'
                : 'Language: English · Click to switch to Portuguese'
            }
            className="h-8 rounded-lg border border-[#2b2f38] bg-[#16181c] px-2.5 font-mono text-[11px] font-medium text-zinc-300 transition hover:border-zinc-500 hover:bg-[#1c1f24] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
          >
            {locale.toUpperCase()}
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-[#22252b]">
              {demoMode && health?.db && (
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/login');
                  }}
                  className="hidden sm:inline-flex rounded-lg border border-[#2b2f38] bg-[#16181c] px-2.5 py-1.5 text-xs font-medium text-[#e5e7eb] transition hover:border-[#3a404c] hover:bg-[#1e2128] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
                >
                  {t('Entrar na conta')}
                </button>
              )}

              <Link
                to="/configuracoes"
                title={t('Configurações da conta e privacidade', 'Account & privacy settings')}
                aria-label={t('Abrir configurações da conta', 'Open account settings')}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg border px-2 py-1 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]',
                  location.pathname === '/configuracoes'
                    ? 'border-[#3a404c] bg-[#1c1f24] text-[#f3f4f6]'
                    : 'border-[#2b2f38] bg-[#16181c] text-zinc-300 hover:border-zinc-500 hover:text-white',
                )}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={user.name}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-[#24272f] text-[10px] font-semibold text-[#e5e7eb]">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden md:inline font-medium max-w-[110px] truncate">
                  {user.name}
                </span>
                <Settings size={13} aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label={t('Sair da conta', 'Sign out of account')}
                title={t('Sair da conta', 'Sign out')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2b2f38] bg-[#16181c] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-500 hover:bg-[#1c1f24] hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
              >
                <LogOut size={14} aria-hidden="true" />
                <span className="hidden lg:inline">{t('Sair')}</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg bg-[#f3f4f6] px-3.5 py-1.5 text-xs font-semibold text-[#0f1012] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
            >
              {t('Entrar')}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
