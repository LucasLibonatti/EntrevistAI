import { ArrowRight, Mic, Video } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import { cn } from '../lib/cn';

const STEPS = [
  {
    num: '01',
    title: 'Configure vaga e currículo',
    body: 'Cole os requisitos da vaga, seu currículo e teste microfone e câmera antes de entrar.',
  },
  {
    num: '02',
    title: 'Responda por voz ou texto',
    body: 'Converse em tempo real com legendas, cronômetro e um botão de dica caso trave.',
  },
  {
    num: '03',
    title: 'Revise cada resposta',
    body: 'Veja sua avaliação por pergunta e sugestões baseadas no seu currículo.',
  },
];

export function LandingPage() {
  const { user, health, interviewers, enterDemoMode } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();

  const handleQuickDemo = () => {
    enterDemoMode('Candidato');
    navigate('/preparacao');
  };

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 py-12 sm:py-16 space-y-16">
        {/* Hero assimétrico + preview real */}
        <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="font-mono text-xs uppercase tracking-wider text-[#9ca3af]">
              {t('Baseado em 20 entrevistas reais em português')}
            </p>

            <h1 className="hero-title text-5xl tracking-tight sm:text-5xl leading-[1.08] text-[#f3f4f6]">
              {t('Prepare sua próxima entrevista.')}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#9ca3af] sm:text-lg">
              {t(
                'Pratique com perguntas sobre a vaga e o seu currículo. Ao terminar, veja onde suas respostas foram claras e quais merecem mais detalhes.',
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={user ? '/preparacao' : '/login'}
                className="inline-flex items-center gap-2 rounded-lg bg-[#a2efd6] px-5 py-3 text-sm font-semibold text-[#0f1012] transition hover:bg-white"
              >
                <span>{user ? t('Preparar entrevista') : t('Começar entrevista')}</span>
                <ArrowRight size={16} />
              </Link>

              {!user && !health?.db && (
                <button
                  type="button"
                  onClick={handleQuickDemo}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#2b2f38] bg-[#16181c] px-5 py-3 text-sm font-medium text-[#e5e7eb] transition hover:border-[#343842] hover:bg-[#1c1f24] cursor-pointer"
                >
                  <Video size={16} className="text-[#9ca3af]" />
                  {t('Testar sem conta')}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#22252b] pt-5 text-xs text-[#9ca3af]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#9ca3af]" />
                {t('4 perfis de pressão')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mic size={13} className="text-[#9ca3af]" />
                {t('Voz em português')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                {t('Avaliação por resposta')}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <aside className="relative overflow-hidden rounded-2xl border border-[#3b5152]">
              <img src="/entrevistadores/desafiador.jpg" alt="Entrevistador virtual em uma sala de reunião" className="aspect-[3/2] w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-5 pb-4 pt-10">
                <p className="font-semibold text-white">{t('Entrevista técnica')}</p>
                <p className="text-sm text-[#cde4dd]">
                  {t('Simulação com inteligência artificial')}
                </p>
              </div>
            </aside>
          </div>
        </section>

        {/* Os 4 entrevistadores */}
        <section className="border-t border-[#22252b] pt-12 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-[#f3f4f6]">
              {t('Escolha quem vai te entrevistar')}
            </h2>
            <p className="text-sm text-[#9ca3af]">
              {t('Cada perfil conduz a entrevista com um foco e um nível de exigência próprios.')}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {interviewers.map((persona) => (
              <article
                key={persona.id}
                className="rounded-xl border border-[#262930] bg-[#16181c] p-5 flex flex-col justify-between gap-4 transition hover:border-[#343842]"
              >
                <img src={`/entrevistadores/${persona.id}.jpg`} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" />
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
                <h3 className="text-base font-semibold text-[#f3f4f6]">{t(step.title)}</h3>
                <p className="text-sm leading-relaxed text-[#9ca3af]">{t(step.body)}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-[#22252b] pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#6b7280]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-[#9ca3af]">EntrevistAI</span>
            <span>·</span>
            <span>{t('Simulador de entrevistas em português')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/termos" className="hover:text-[#f3f4f6]">
              {t('Termos de Uso')}
            </Link>
            <Link to="/privacidade" className="hover:text-[#f3f4f6]">
              {t('Privacidade (LGPD)')}
            </Link>
            <Link to="/diretrizes" className="hover:text-[#f3f4f6]">
              {t('Diretrizes')}
            </Link>
            <Link to="/suporte" className="hover:text-[#f3f4f6]">
              {t('Suporte')}
            </Link>
            <a
              href="https://github.com/LucasLibonatti/EntrevistAI"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#f3f4f6]"
            >
              GitHub
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default LandingPage;
