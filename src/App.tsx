import { useEffect, useState } from 'react';
import { Mic, ShieldCheck, Sparkles, Trophy, Video } from 'lucide-react';
import { cn } from './lib/cn';

interface InterviewerCard {
  id: string;
  nome: string;
  titulo: string;
  nivel_pressao: number;
  descricao: string;
  perguntas_por_hora_min: number;
  perguntas_por_hora_max: number;
}

interface HealthResponse {
  ok: boolean;
  db: boolean;
  groq: boolean;
}

const FALLBACK_INTERVIEWERS: InterviewerCard[] = [
  {
    id: 'calmo',
    nome: 'O Calmo',
    titulo: 'RH / Tech Recruiter',
    nivel_pressao: 1,
    descricao:
      'Amigável e acolhedor. Foca em soft skills, trajetória e fit cultural, reformulando perguntas com calma se você travar.',
    perguntas_por_hora_min: 8,
    perguntas_por_hora_max: 10,
  },
  {
    id: 'curioso',
    nome: 'O Curioso',
    titulo: 'Tech Lead Investigativo',
    nivel_pressao: 2,
    descricao:
      'Analítico e investigativo. Explora seus projetos do currículo e questiona a fundo decisões técnicas e arquiteturais.',
    perguntas_por_hora_min: 12,
    perguntas_por_hora_max: 15,
  },
  {
    id: 'desafiador',
    nome: 'O Desafiador',
    titulo: 'Engenheiro Sênior',
    nivel_pressao: 3,
    descricao:
      'Direto e exigente. Cruza requisitos da vaga com lacunas do currículo, cobra métricas concretas e usa silêncios estratégicos.',
    perguntas_por_hora_min: 10,
    perguntas_por_hora_max: 12,
  },
  {
    id: 'provocador',
    nome: 'O Provocador',
    titulo: 'Stress Test / Cético',
    nivel_pressao: 4,
    descricao:
      'Cético e incisivo. Desmonta respostas ensaiadas, usa inversões de clichê e dilemas sob pressão para testar compostura.',
    perguntas_por_hora_min: 8,
    perguntas_por_hora_max: 10,
  },
];

const PRESSURE_STYLES: Record<number, string> = {
  1: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  2: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  3: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  4: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
};

export function App() {
  const [interviewers, setInterviewers] = useState<InterviewerCard[]>(FALLBACK_INTERVIEWERS);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/health', { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<HealthResponse>) : null))
      .then((data) => {
        if (data) setHealth(data);
      })
      .catch(() => {});

    fetch('/api/interviewers', { signal: controller.signal })
      .then((res) =>
        res.ok ? (res.json() as Promise<{ interviewers?: InterviewerCard[] }>) : null,
      )
      .then((data) => {
        if (data?.interviewers && data.interviewers.length > 0) {
          setInterviewers(data.interviewers);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <Video size={18} />
            </div>
            <div>
              <span className="font-bold tracking-tight text-lg">EntrevistAI</span>
              <span className="ml-2 rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-400">
                Base v0.1
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span
              className={cn(
                'inline-block h-2 w-2 rounded-full',
                health?.ok ? 'bg-emerald-400' : 'bg-zinc-600',
              )}
            />
            <span>{health?.ok ? 'API Hono online' : 'Modo offline (catálogo local)'}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-14 space-y-14">
        <section className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Sparkles size={14} />
            Baseado em 20 entrevistas reais em português
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Perca o medo de entrevista treinando em um ambiente real.
          </h1>
          <p className="text-base leading-relaxed text-zinc-400 sm:text-lg">
            Simulador estilo Google Meet com 4 personalidades de entrevistador, transcrição de fala
            em tempo real e relatório pós-entrevista no formato de análise de partidas do Chess.com.
          </p>

          <div className="flex flex-wrap gap-3 pt-2 text-xs text-zinc-300">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5">
              <Mic size={14} className="text-emerald-400" />
              Whisper STT + Llama (Groq)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5">
              <Trophy size={14} className="text-amber-400" />
              Relatório Chess.com (Brilhante → Capivarada)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5">
              <ShieldCheck size={14} className="text-sky-400" />
              Neon PostgreSQL + Better Auth
            </span>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-bold tracking-tight">Perfis de Entrevistadores</h2>
            <span className="text-xs text-zinc-500">Fases 3–5 em construção</span>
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
                        PRESSURE_STYLES[persona.nivel_pressao] ?? PRESSURE_STYLES[1],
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
      </main>
    </div>
  );
}

export default App;
