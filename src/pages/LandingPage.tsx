import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  Captions,
  Check,
  Mic,
  PhoneOff,
  Video,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import { cn } from '../lib/cn';
import type { PersonaId } from '../types/interview';

const PERSONA_UI: Record<
  PersonaId,
  {
    photo: string;
    summary: string;
    tags: [string, string];
    sampleCaption: string;
    sampleFeedback: string;
  }
> = {
  calmo: {
    photo: '/entrevistadores/calmo.jpg',
    summary: 'Acolhedor e paciente, foca em trajetória, comunicação e fit cultural.',
    tags: ['Soft skills', 'Fit cultural'],
    sampleCaption:
      'Fique à vontade para responder no seu ritmo. Pode me contar uma situação em que você ajudou o time a destravar uma entrega?',
    sampleFeedback: 'Boa contextualização inicial. Faltou apenas citar o resultado numérico.',
  },
  curioso: {
    photo: '/entrevistadores/curioso.jpg',
    summary: 'Investigativo, aprofunda decisões técnicas e escolhas de arquitetura do currículo.',
    tags: ['Arquitetura', 'Follow-ups'],
    sampleCaption:
      'Por que você escolheu PostgreSQL em vez de NoSQL nesse projeto do currículo e quais trade-offs avaliou?',
    sampleFeedback: 'Explicou bem os trade-offs entre consistência relacional e schema flexível.',
  },
  desafiador: {
    photo: '/entrevistadores/desafiador.jpg',
    summary: 'Direto e exigente, cruza requisitos da vaga com lacunas reais e cobra métricas.',
    tags: ['Métricas', 'Lacunas no CV'],
    sampleCaption:
      'Você mencionou ganho de performance, mas sem números. Qual era a latência antes e depois da sua mudança?',
    sampleFeedback: 'Resposta objetiva com métrica real (1,8s → 120ms) e protagonismo claro.',
  },
  provocador: {
    photo: '/entrevistadores/Provocador.webp',
    summary: 'Cético e incisivo, testa compostura emocional e desmonta discursos ensaiados.',
    tags: ['Stress test', 'Compostura'],
    sampleCaption:
      'Isso soa como resposta pronta de livro. Na prática, qual foi o erro técnico mais caro que você já cometeu?',
    sampleFeedback: 'Manteve a calma sob pressão e assumiu responsabilidade sem clichês.',
  },
};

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
  const [selectedPersona, setSelectedPersona] = useState<PersonaId>('calmo');

  const activePersona =
    interviewers.find((p) => p.id === selectedPersona) ?? interviewers[0];
  const activeUi = PERSONA_UI[selectedPersona] ?? PERSONA_UI.calmo;

  const targetRoute = user
    ? `/preparacao?persona=${selectedPersona}`
    : `/login?persona=${selectedPersona}`;

  const handleQuickDemo = () => {
    enterDemoMode('Candidato');
    navigate(`/preparacao?persona=${selectedPersona}`);
  };

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 py-12 sm:py-16 space-y-16">
        {/* Hero assimétrico + mockup interativo da sala */}
        <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-400">
              {t('Baseado em 20 entrevistas reais em português')}
            </p>

            <h1 className="hero-title text-4xl sm:text-5xl leading-[1.08] text-zinc-100">
              {t('Prepare sua próxima entrevista.')}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-zinc-300 sm:text-lg">
              {t(
                'Pratique com perguntas sobre a vaga e o seu currículo. Ao terminar, veja onde suas respostas foram claras e quais merecem mais detalhes.',
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={targetRoute}
                className="inline-flex items-center gap-2 rounded-lg bg-[#a2efd6] px-5 py-3 text-sm font-semibold text-[#0f1012] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
              >
                <span>
                  {user
                    ? `${t('Preparar entrevista')} · ${activePersona?.nome ?? ''}`
                    : `${t('Começar entrevista')} · ${activePersona?.nome ?? ''}`}
                </span>
                <ArrowRight size={16} />
              </Link>

              {!user && !health?.db && (
                <button
                  type="button"
                  onClick={handleQuickDemo}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#343842] bg-[#16181c] px-5 py-3 text-sm font-medium text-zinc-200 transition hover:border-zinc-500 hover:bg-[#1c1f24] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]"
                >
                  <Video size={16} className="text-zinc-300" />
                  {t('Testar sem conta')}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#262930] pt-5 text-xs text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a2efd6]" />
                {t('4 perfis de pressão')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mic size={13} className="text-zinc-300" />
                {t('Voz em português')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                {t('Avaliação por resposta')}
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <aside
              aria-label="Prévia interativa da sala de entrevista"
              className="rounded-2xl border border-[#2b2f38] bg-[#16181c] overflow-hidden shadow-2xl"
            >
              {/* Barra estilo Google Meet */}
              <div className="flex items-center justify-between border-b border-[#262930] bg-[#131519] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-mono text-[11px] text-zinc-300">
                    EntrevistAI · Sala ao vivo
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#1c1f24] px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                    04:32
                  </span>
                  <span className="rounded border border-[#2b2f38] bg-[#1c1f24] px-2 py-0.5 text-[11px] font-medium text-[#a2efd6]">
                    {activePersona?.nome ?? 'O Calmo'}
                  </span>
                </div>
              </div>

              {/* Palco simulado */}
              <div className="relative p-4 space-y-3 bg-[#10191d]">
                <div className="relative overflow-hidden rounded-xl border border-[#2d3d42] bg-[#142228] aspect-[16/9]">
                  <img
                    src={activeUi.photo}
                    alt={`Prévia de ${activePersona?.nome ?? 'entrevistador'}`}
                    className="h-full w-full object-cover object-[50%_28%]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#081214]/90 via-transparent to-black/25" />

                  {/* Badge falando + onda sonora CSS */}
                  <div className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-full bg-[#102127]/90 border border-[#30464c] px-3 py-1 text-[11px] font-medium text-zinc-100">
                    <span className="mockup-wave inline-flex h-3 items-center gap-0.5" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                    <span>{activePersona?.nome ?? 'Entrevistador'} falando</span>
                  </div>

                  {/* Mini self-view candidato */}
                  <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-lg border border-[#3a4d52] bg-[#16272c]/95 px-2.5 py-1.5 text-[11px] text-zinc-200 shadow-lg">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span>Você</span>
                  </div>

                  {/* Legenda em tempo real simulada */}
                  <div className="absolute bottom-3 left-3 right-24 rounded-lg border border-white/10 bg-black/70 px-3 py-2 backdrop-blur-sm">
                    <p className="text-xs leading-snug text-zinc-100 line-clamp-2">
                      “{activeUi.sampleCaption}”
                    </p>
                  </div>
                </div>

                {/* Controles Meet + onda de microfone */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#262930] bg-[#13161b] px-3 py-2">
                  <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/35 px-3 py-1 text-[11px] font-medium text-emerald-300">
                    <Mic size={13} />
                    <span>Mic ativo</span>
                    <span className="mockup-wave inline-flex h-2.5 items-center gap-0.5" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-zinc-300">
                    <span
                      aria-hidden="true"
                      className="grid h-7 w-7 place-items-center rounded-full border border-[#2b2f38] bg-[#1c1f24]"
                    >
                      <Camera size={13} />
                    </span>
                    <span
                      aria-hidden="true"
                      className="grid h-7 w-7 place-items-center rounded-full border border-[#a2efd6]/40 bg-[#192b2b] text-[#a2efd6]"
                    >
                      <Captions size={13} />
                    </span>
                    <span
                      aria-hidden="true"
                      className="grid h-7 w-8 place-items-center rounded-full bg-rose-600 text-white"
                    >
                      <PhoneOff size={13} />
                    </span>
                  </div>
                </div>

                {/* Mini-preview de feedback pós-resposta */}
                <div className="rounded-xl border border-[#262930] bg-[#16181c] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                        Excelente
                      </span>
                      <span className="font-mono text-xs font-semibold text-zinc-200">
                        91/100
                      </span>
                    </div>
                    <div className="flex items-center gap-1" aria-label="Critérios STAR">
                      {(['S', 'T', 'A', 'R'] as const).map((letter, idx) => (
                        <span
                          key={letter}
                          className={cn(
                            'grid h-5 w-5 place-items-center rounded border font-mono text-[10px] font-semibold',
                            idx < 3
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-[#2b2f38] bg-[#111214] text-zinc-400',
                          )}
                        >
                          {letter}
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-300">{activeUi.sampleFeedback}</p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Os 4 entrevistadores (cards selecionáveis sincronizados com o Hero) */}
        <section className="border-t border-[#262930] pt-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold tracking-tight text-zinc-100">
                {t('Escolha quem vai te entrevistar')}
              </h2>
              <p className="text-sm text-zinc-400">
                {t('Clique em um perfil para pré-visualizar a sala e iniciar com ele.')}
              </p>
            </div>
            <span className="font-mono text-xs text-zinc-400">
              {t('Perfil ativo')}: <strong className="text-[#a2efd6]">{activePersona?.nome}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {interviewers.map((persona) => {
              const isSelected = persona.id === selectedPersona;
              const meta = PERSONA_UI[persona.id] ?? PERSONA_UI.calmo;
              return (
                <button
                  key={persona.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedPersona(persona.id)}
                  className={cn(
                    'group h-full w-full text-left rounded-xl border p-4 flex flex-col gap-3.5 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a2efd6]',
                    isSelected
                      ? 'ring-2 ring-[#a2efd6] border-[#a2efd6] bg-[#142322]'
                      : 'border-[#2b2f38] bg-[#16181c] hover:border-zinc-500 hover:bg-[#1a1d22]',
                  )}
                >
                  <div className="relative overflow-hidden rounded-lg">
                    <img
                      src={meta.photo}
                      alt={persona.nome}
                      loading="lazy"
                      className="aspect-[3/2] w-full object-cover object-[50%_25%] transition duration-300 group-hover:scale-[1.02]"
                    />
                    {isSelected && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-[#a2efd6] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0f1012] shadow">
                        <Check size={11} strokeWidth={3} />
                        Selecionado
                      </span>
                    )}
                  </div>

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
                              step <= persona.nivel_pressao
                                ? isSelected
                                  ? 'bg-[#a2efd6]'
                                  : 'bg-zinc-200'
                                : 'bg-zinc-700',
                            )}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-[11px] text-zinc-300">
                        Pressão {persona.nivel_pressao}/4
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {persona.perguntas_por_hora_min}-{persona.perguntas_por_hora_max}/h
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <h3 className="text-base font-semibold text-zinc-100">{persona.nome}</h3>
                    <p className="text-xs font-medium text-zinc-300">{persona.titulo}</p>
                  </div>

                  <p className="text-sm leading-relaxed text-zinc-400">{meta.summary}</p>

                  <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#262930]">
                    <div className="flex flex-wrap gap-1.5">
                      {meta.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[#2b2f38] bg-[#111214] px-2 py-0.5 text-[11px] text-zinc-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span
                      className={cn(
                        'text-[11px] font-semibold',
                        isSelected ? 'text-[#a2efd6]' : 'text-zinc-400 group-hover:text-zinc-200',
                      )}
                    >
                      {isSelected ? 'Ativo' : 'Selecionar'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Como funciona */}
        <section className="border-t border-[#262930] pt-12 space-y-6">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-100">
            {t('Como funciona na prática')}
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-xl border border-[#262930] bg-[#16181c] p-5 space-y-2"
              >
                <span className="block font-mono text-xs text-zinc-400">{step.num}</span>
                <h3 className="text-base font-semibold text-zinc-100">{t(step.title)}</h3>
                <p className="text-sm leading-relaxed text-zinc-400">{t(step.body)}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-[#262930] pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-zinc-200">EntrevistAI</span>
            <span>·</span>
            <span>{t('Simulador de entrevistas em português')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/termos" className="hover:text-zinc-100">
              {t('Termos de Uso')}
            </Link>
            <Link to="/privacidade" className="hover:text-zinc-100">
              {t('Privacidade (LGPD)')}
            </Link>
            <Link to="/diretrizes" className="hover:text-zinc-100">
              {t('Diretrizes')}
            </Link>
            <Link to="/suporte" className="hover:text-zinc-100">
              {t('Suporte')}
            </Link>
            <a
              href="https://github.com/LucasLibonatti/EntrevistAI"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-100"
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
