import { ArrowRight, Mic, Video } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { cn } from '../lib/cn';

const STEPS = [
  {
    num: '01',
    title: 'Configure vaga e currículo',
    body: 'Cole os requisitos da vaga, seu currículo e teste microfone e câmera no lobby.',
  },
  {
    num: '02',
    title: 'Responda por voz ou texto',
    body: 'Converse em tempo real com legendas, cronômetro e um botão de dica caso trave.',
  },
  {
    num: '03',
    title: 'Revise cada resposta',
    body: 'Receba sua precisão geral, classificação de Brilhante a Capivarada e sugestões usando apenas o que está no seu currículo.',
  },
];

export function LandingPage() {
  const { user, health, interviewers, enterDemoMode } = useAuth();
  const navigate = useNavigate();

  const handleQuickDemo = () => {
    enterDemoMode('Candidato');
    navigate('/lobby');
  };

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 py-12 sm:py-16 space-y-16">
        {/* Hero assimétrico + preview real */}
        <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="font-mono text-xs uppercase tracking-wider text-[#9ca3af]">
              Baseado em 20 entrevistas reais em português
            </p>

            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl leading-[1.08] text-[#f3f4f6]">
              Treine entrevistas reais antes da hora H.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#9ca3af] sm:text-lg">
              Simule a conversa em uma sala parecida com o Google Meet, com quatro perfis de
              entrevistador que leem seu currículo junto com a vaga. No final, veja a nota de cada
              resposta.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={user ? '/lobby' : '/login'}
                className="inline-flex items-center gap-2 rounded-lg bg-[#f3f4f6] px-5 py-3 text-sm font-semibold text-[#0f1012] transition hover:bg-white"
              >
                <span>{user ? 'Abrir lobby' : 'Começar treino'}</span>
                <ArrowRight size={16} />
              </Link>

              {!user && !health?.db && (
                <button
                  type="button"
                  onClick={handleQuickDemo}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#2b2f38] bg-[#16181c] px-5 py-3 text-sm font-medium text-[#e5e7eb] transition hover:border-[#343842] hover:bg-[#1c1f24] cursor-pointer"
                >
                  <Video size={16} className="text-[#9ca3af]" />
                  Testar sem conta
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#22252b] pt-5 text-xs text-[#9ca3af]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#9ca3af]" />
                4 perfis de pressão
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mic size={13} className="text-[#9ca3af]" />
                Voz em português
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="font-mono text-[#d1d5db]">!! → ??</span>
                Análise lance a lance
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <aside className="rounded-xl border border-[#262930] bg-[#16181c] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#22252b] bg-[#131519] px-4 py-2.5">
                <span className="font-mono text-[11px] text-[#9ca3af]">
                  Sala · Turno 3 · 06:14
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9ca3af]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Em chamada
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#9ca3af]">
                    O Desafiador
                  </p>
                  <p className="text-sm leading-relaxed text-[#f3f4f6]">
                    “Você citou redução de tempo de resposta no projeto. Qual era o gargalo exato e
                    o que você mudou?”
                  </p>
                </div>

                <div className="border-t border-[#22252b] pt-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                      <span className="font-mono">?!</span>
                      <span>Imprecisão</span>
                    </span>
                    <span className="font-mono text-xs text-[#9ca3af]">64/100</span>
                  </div>

                  <div className="rounded-lg border border-[#24272f] border-l-2 border-l-cyan-400 bg-[#111214] p-3.5 space-y-1">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                      Melhor jogada
                    </p>
                    <p className="text-xs leading-relaxed text-[#d1d5db]">
                      Mostre o antes e depois com número: “As consultas sem índice levavam 1,8s;
                      após criar o índice composto no PostgreSQL, o tempo caiu para 120ms.”
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Os 4 entrevistadores */}
        <section className="border-t border-[#22252b] pt-12 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-[#f3f4f6]">
              Escolha quem vai te entrevistar
            </h2>
            <p className="text-sm text-[#9ca3af]">
              Cada perfil muda o ritmo, a cobrança por detalhes e o tempo de silêncio após sua
              resposta.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {interviewers.map((persona) => (
              <article
                key={persona.id}
                className="rounded-xl border border-[#262930] bg-[#16181c] p-5 flex flex-col justify-between gap-4 transition hover:border-[#343842]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex items-center gap-2"
                      title={`Pressão ${persona.nivel_pressao} de 4`}
                    >
                      <div className="flex items-center gap-1" aria-hidden="true">
                        {[1, 2, 3, 4].map((step) => (
                          <span
                            key={step}
                            className={cn(
                              'h-2.5 w-1 rounded-xs',
                              step <= persona.nivel_pressao ? 'bg-[#f3f4f6]' : 'bg-[#2a2e37]',
                            )}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-[11px] text-[#9ca3af]">
                        Pressão {persona.nivel_pressao}/4
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#6b7280]">
                      {persona.perguntas_por_hora_min}-{persona.perguntas_por_hora_max}/h
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-[#f3f4f6]">{persona.nome}</h3>
                    <p className="text-xs text-[#9ca3af]">{persona.titulo}</p>
                  </div>

                  <p className="text-sm leading-relaxed text-[#9ca3af]">{persona.descricao}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Como funciona */}
        <section className="border-t border-[#22252b] pt-12">
          <div className="grid gap-6 md:grid-cols-3">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-xl border border-[#262930] bg-[#16181c] p-5 space-y-2"
              >
                <span className="block font-mono text-xs text-[#6b7280]">{step.num}</span>
                <h3 className="text-base font-semibold text-[#f3f4f6]">{step.title}</h3>
                <p className="text-sm leading-relaxed text-[#9ca3af]">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-[#22252b] pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6b7280]">
          <span className="font-medium text-[#9ca3af]">EntrevistAI</span>
          <span>Simulador de entrevistas em português</span>
        </footer>
      </main>
    </div>
  );
}

export default LandingPage;
