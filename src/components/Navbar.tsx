import { History, LogOut, Sparkles, Video } from 'lucide-react';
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
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400 transition group-hover:bg-emerald-500/25">
            <Video size={18} />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold tracking-tight text-lg text-zinc-100">EntrevistAI</span>
            <span
              className={cn(
                'hidden sm:inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                health?.db && !demoMode
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  health?.db && !demoMode ? 'bg-emerald-400' : 'bg-amber-400',
                )}
              />
              {demoMode ? 'Modo Local' : health?.db ? 'Neon Online' : 'Sem DB'}
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {user && (
            <>
              <Link
                to="/lobby"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition',
                  location.pathname === '/lobby'
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100',
                )}
              >
                <Sparkles size={15} className="text-emerald-400" />
                <span>Lobby</span>
              </Link>
              <Link
                to="/historico"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition',
                  location.pathname === '/historico'
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100',
                )}
              >
                <History size={15} />
                <span className="hidden sm:inline">Histórico</span>
              </Link>
            </>
          )}

          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-zinc-800">
              {demoMode && health?.db && (
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/login');
                  }}
                  className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 cursor-pointer"
                >
                  Entrar com Neon
                </button>
              )}
              <div className="hidden md:flex flex-col text-right leading-tight">
                <span className="text-xs font-semibold text-zinc-200">{user.name}</span>
                <span className="text-[11px] text-zinc-500">
                  {demoMode ? 'Sessão local' : user.email}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sair da conta"
                title="Sair"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 cursor-pointer"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              Entrar
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
