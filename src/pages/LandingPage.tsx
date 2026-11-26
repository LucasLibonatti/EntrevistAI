import { ArrowRight, Mic, ShieldCheck, Sparkles, Trophy, Video } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { cn } from '../lib/cn';

const PRESSURE_BADGES: Record<number, string> = {
  1: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  2: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  3: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  4: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
};

export function LandingPage() {
  const { user, health, interviewers, enterDemoMode } = useAuth();
  const navigate = useNavigate();

  const handleQuickDemo = () => {
    enterDemoMode('Candidato');
    navigate('/lobby');
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 py-14 space-y-16">
        <section className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Sparkles size={14} />
            Modelado em 20 entrevistas reais em português
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl leading-[1.1]">
            Destrave sua fala antes da entrevista real.
          </h1>

          <p className="text-base leading-relaxed text-zinc-400 sm:text-lg">
            Perca o medo de entrevista treinando em uma sala estilo Google Meet com 4 perfis de
            entrevistadores, leitura cruzada do seu currículo com a vaga e análise pós-jogo no
            estilo Chess.com.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={user ? '/lobby' : '/login'}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              <span>{user ? 'Ir para o Lobby' : 'Começar simulação'}</span>
              <ArrowRight size={16} />
            </Link>

            {!user && !health?.db && (
              <button
                type="button"
                onClick={handleQuickDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800 cursor-pointer"
              >
                <Video size={16} className="text-emerald-400" />
                Testar no Modo Local
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-2 text-xs text-zinc-300">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5">
              <Mic size={14} className="text-emerald-400" />
              Whisper STT + Llama (Groq)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5">
              <Trophy size={14} className="text-amber-400" />
              Lances: Brilhante → Capivarada
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5">
              <ShieldCheck size={14} className="text-sky-400" />
              Neon PostgreSQL + Better Auth
            </span>
          </div>
        </section>

        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Escolha quem vai te entrevistar</h2>
              <p className="text-sm text-zinc-400">
                Cada persona segue ritmo, profundidade de follow-ups e nível de pressão próprios.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {interviewers.map((persona) => (
              <article
                key={persona.id}
                className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5 flex flex-col justify-between gap-4 transition hover:border-zinc-700"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                        PRESSURE_BADGES[persona.nivel_pressao] ?? PRESSURE_BADGES[1],
                      )}
                    >
                      Pressão {persona.nivel_pressao}/4
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {persona.perguntas_por_hora_min}–{persona.perguntas_por_hora_max} perg/h
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-100">{persona.nome}</h3>
                    <p className="text-xs font-medium text-emerald-400">{persona.titulo}</p>
                  </div>
                  <p className="text-sm leading-relaxed text-zinc-400">{persona.descricao}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              1. Lobby & Check-in
            </span>
            <h3 className="text-base font-bold">Vaga + Currículo + Webcam</h3>
            <p className="text-sm text-zinc-400">
              Cole a descrição da vaga e seu currículo, escolha a persona e teste microfone e câmera
              antes de entrar na sala.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
              2. Sala Google Meet
            </span>
            <h3 className="text-base font-bold">Simulação com Legendas (CC)</h3>
            <p className="text-sm text-zinc-400">
              Ambiente focado em grid dividido, cronômetro, dica tática rápida e follow-ups
              realistas no método STAR.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              3. Análise Chess.com
            </span>
            <h3 className="text-base font-bold">Score de Precisão e Melhor Jogada</h3>
            <p className="text-sm text-zinc-400">
              Cada resposta é classificada de Brilhante a Capivarada com sugestão de melhoria
              ancorada apenas nos fatos do seu currículo.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default LandingPage;
