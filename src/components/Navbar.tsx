import { History, LogOut } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { cn } from '../lib/cn';

export function Navbar() {
  const { user, health, demoMode, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#22252b] bg-[#0f1012]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="brand-mark grid h-8 w-8 place-items-center rounded-lg border border-[#2b2f38] bg-[#181a1f] text-[#f3f4f6] transition group-hover:border-[#3a404c]">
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
              <span className="hidden sm:inline-flex items-center rounded-md border border-[#2b2f38] bg-[#16181c] px-2 py-0.5 text-[11px] font-medium text-[#9ca3af]">
                Modo local
              </span>
            )}
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {user && (
            <>
              <Link
                to="/preparacao"
                className={cn(
                  'inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium transition',
                  location.pathname === '/preparacao'
                    ? 'bg-[#1c1f24] text-[#f3f4f6]'
                    : 'text-[#9ca3af] hover:bg-[#16181c] hover:text-[#f3f4f6]',
                )}
              >
                Preparação
              </Link>
              <Link
                to="/historico"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition',
                  location.pathname === '/historico'
                    ? 'bg-[#1c1f24] text-[#f3f4f6]'
                    : 'text-[#9ca3af] hover:bg-[#16181c] hover:text-[#f3f4f6]',
                )}
              >
                <History size={15} />
                <span className="hidden sm:inline">Histórico</span>
              </Link>
            </>
          )}

          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-[#22252b]">
              {demoMode && health?.db && (
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/login');
                  }}
                  className="rounded-lg border border-[#2b2f38] bg-[#16181c] px-3 py-1.5 text-xs font-medium text-[#e5e7eb] transition hover:border-[#3a404c] hover:bg-[#1e2128] cursor-pointer"
                >
                  Entrar na conta
                </button>
              )}
              <div className="hidden md:flex flex-col text-right leading-tight">
                <span className="text-xs font-medium text-[#f3f4f6]">{user.name}</span>
                <span className="text-[11px] text-[#6b7280]">
                  {demoMode ? 'Sessão local' : user.email}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sair da conta"
                title="Sair"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#262930] bg-[#16181c] px-3 py-1.5 text-xs font-medium text-[#9ca3af] transition hover:border-[#343842] hover:bg-[#1c1f24] hover:text-[#f3f4f6] cursor-pointer"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] transition hover:bg-white"
            >
              Entrar
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
