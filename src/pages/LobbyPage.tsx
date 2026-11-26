import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CameraOff,
  FileText,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { useMediaPreview } from '../hooks/useMediaPreview';
import { createInterview } from '../lib/api';
import { cn } from '../lib/cn';
import { createDemoInterview } from '../lib/demoStorage';
import type { PersonaId, SeniorityLevel } from '../types/interview';

const SAMPLE_JOB_DESCRIPTION = `Desenvolvedor(a) Full-Stack Júnior (React + TypeScript + Node/SQL)
Requisitos:
- Experiência com React, TypeScript, consumo de APIs REST e Git/GitHub.
- Conhecimento em banco de dados relacional (PostgreSQL / SQL) e modelagem básica.
- Boa comunicação para explicar decisões técnicas, trabalhar em equipe e investigar bugs.
Diferenciais:
- Projetos em produção com testes automatizados e boas práticas de segurança.`;

const SAMPLE_RESUME = `Lucas — Desenvolvedor Full-Stack em formação (Ciência da Computação, 4º semestre).
Experiência prática em projetos web com React, TypeScript, Vite, Tailwind CSS, Hono, PostgreSQL (Neon) e Git/GitHub.
Projetos principais:
1. OmniLearn: plataforma educacional com IA, autenticação Better Auth, banco Neon PostgreSQL e testes com Vitest.
2. MatchBook: aplicação web de recomendação de livros com backend serverless em Hono e integração com Groq API.`;

const PRESSURE_COLORS: Record<number, string> = {
  1: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  2: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  3: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  4: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
};

export function LobbyPage() {
  const { user, profile, interviewers, loading, demoMode, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [selectedPersona, setSelectedPersona] = useState<PersonaId>('curioso');
  const [empresaVaga, setEmpresaVaga] = useState('');
  const [nivel, setNivel] = useState<SeniorityLevel>('junior');
  const [descricaoVaga, setDescricaoVaga] = useState('');
  const [curriculoDraft, setCurriculoDraft] = useState<string | null>(null);
  const [salvarPadrao, setSalvarPadrao] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const curriculoUsado = curriculoDraft ?? profile?.curriculo_padrao ?? '';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const media = useMediaPreview({ autoStart: true });

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = media.stream;
  }, [media.stream]);

  if (!loading && !user) {
    return <Navigate to="/login" replace />;
  }

  const handleLoadExample = () => {
    if (!empresaVaga.trim()) setEmpresaVaga('Desenvolvedor Full-Stack Júnior — Empresa Tech');
    setNivel('junior');
    setDescricaoVaga(SAMPLE_JOB_DESCRIPTION);
    if (!curriculoUsado.trim()) setCurriculoDraft(SAMPLE_RESUME);
  };

  const handleImportTextFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setCurriculoDraft(text.slice(0, 30_000));
      setError(null);
    } catch {
      setError('Não foi possível ler o arquivo selecionado.');
    } finally {
      e.target.value = '';
    }
  };

  const handleStartInterview = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (empresaVaga.trim().length < 2) {
      setError('Informe a empresa e o cargo desejado.');
      return;
    }
    if (descricaoVaga.trim().length < 20) {
      setError('Cole a descrição completa da vaga (mínimo 20 caracteres).');
      return;
    }
    if (curriculoUsado.trim().length < 30) {
      setError('Informe o texto do seu currículo (mínimo 30 caracteres).');
      return;
    }

    const payload = {
      interviewer_id: selectedPersona,
      empresa_vaga: empresaVaga.trim(),
      nivel,
      descricao_vaga: descricaoVaga.trim(),
      curriculo_usado: curriculoUsado.trim(),
      salvar_curriculo_padrao: salvarPadrao,
    };

    setSubmitting(true);
    try {
      let createdId = '';
      if (demoMode) {
        const personaObj =
          interviewers.find((p) => p.id === selectedPersona) ?? interviewers[0];
        const record = createDemoInterview(payload, personaObj);
        createdId = record.interview.id;
      } else {
        const res = await createInterview(payload);
        createdId = res.interview.id;
        if (salvarPadrao) {
          void refreshProfile();
        }
      }

      media.stopMedia();
      navigate(`/entrevista/${createdId}`, {
        state: {
          initialVideo: media.cameraEnabled,
          initialAudio: media.micEnabled,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao iniciar a sala de entrevista.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Lobby de Preparação
            </h1>
            <p className="text-sm text-zinc-400">
              Escolha a personalidade do entrevistador, contextualize a vaga e confira câmera e som.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadExample}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 cursor-pointer"
          >
            <Sparkles size={14} className="text-emerald-400" />
            Carregar exemplo rápido
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleStartInterview} className="grid gap-6 lg:grid-cols-12">
          {/* Coluna Esquerda: Persona + Vaga + Currículo */}
          <div className="lg:col-span-7 space-y-6">
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
                1. Selecione o Entrevistador
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {interviewers.map((persona) => {
                  const selected = persona.id === selectedPersona;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      onClick={() => setSelectedPersona(persona.id)}
                      className={cn(
                        'text-left rounded-2xl border p-4 transition cursor-pointer space-y-2',
                        selected
                          ? 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-950/30'
                          : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-zinc-100">{persona.nome}</span>
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                            PRESSURE_COLORS[persona.nivel_pressao] ?? PRESSURE_COLORS[1],
                          )}
                        >
                          Pressão {persona.nivel_pressao}/4
                        </span>
                      </div>
                      <p className="text-xs font-medium text-emerald-400">{persona.titulo}</p>
                      <p className="text-xs leading-relaxed text-zinc-400">{persona.descricao}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
                2. Contexto da Vaga & Currículo
              </h2>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="sm:col-span-2 block space-y-1.5">
                  <span className="text-xs font-medium text-zinc-300">Empresa e Cargo</span>
                  <input
                    type="text"
                    required
                    value={empresaVaga}
                    onChange={(e) => setEmpresaVaga(e.target.value)}
                    placeholder="Ex.: Desenvolvedor Júnior na IT2B"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-zinc-300">Nível</span>
                  <select
                    value={nivel}
                    onChange={(e) => setNivel(e.target.value as SeniorityLevel)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                  >
                    <option value="estagio">Estágio</option>
                    <option value="junior">Júnior</option>
                    <option value="pleno">Pleno</option>
                    <option value="senior">Sênior</option>
                    <option value="lideranca">Liderança</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-300">Descrição da Vaga</span>
                <textarea
                  required
                  rows={4}
                  value={descricaoVaga}
                  onChange={(e) => setDescricaoVaga(e.target.value)}
                  placeholder="Cole os requisitos, responsabilidades e tecnologias da vaga..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500 resize-y"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                    <FileText size={14} className="text-zinc-400" />
                    Seu Currículo (texto)
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    <Upload size={13} />
                    Importar .txt / .md
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,text/plain,text/markdown"
                    onChange={handleImportTextFile}
                    className="hidden"
                  />
                </div>
                <textarea
                  required
                  rows={5}
                  value={curriculoUsado}
                  onChange={(e) => setCurriculoDraft(e.target.value)}
                  placeholder="Cole seu resumo, experiências, projetos e stack..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500 resize-y"
                />
                <label className="inline-flex items-center gap-2 pt-1 text-xs text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={salvarPadrao}
                    onChange={(e) => setSalvarPadrao(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-950 accent-emerald-500"
                  />
                  Salvar como meu currículo padrão para próximas simulações
                </label>
              </div>
            </section>
          </div>

          {/* Coluna Direita: Check-in de Webcam & Microfone */}
          <div className="lg:col-span-5 space-y-4">
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4 sticky top-20">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
                  3. Check-in de Equipamentos
                </h2>
                <button
                  type="button"
                  onClick={() => void media.startMedia()}
                  disabled={media.isInitializing}
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  <RefreshCw size={13} className={media.isInitializing ? 'animate-spin' : ''} />
                  Recarregar
                </button>
              </div>

              <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
                {media.stream && media.cameraEnabled ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-full w-full object-cover scale-x-[-1]"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-500 p-4 text-center">
                    <CameraOff size={28} />
                    <span className="text-xs">
                      {media.permissionError ?? 'Câmera desligada no momento'}
                    </span>
                  </div>
                )}

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={media.toggleMic}
                    aria-label={media.micEnabled ? 'Silenciar microfone' : 'Ativar microfone'}
                    className={cn(
                      'grid h-10 w-10 place-items-center rounded-full border transition cursor-pointer',
                      media.micEnabled
                        ? 'border-zinc-700 bg-zinc-900/90 text-zinc-100 hover:bg-zinc-800'
                        : 'border-rose-500/50 bg-rose-600 text-white hover:bg-rose-500',
                    )}
                  >
                    {media.micEnabled ? <Mic size={17} /> : <MicOff size={17} />}
                  </button>
                  <button
                    type="button"
                    onClick={media.toggleCamera}
                    aria-label={media.cameraEnabled ? 'Desligar câmera' : 'Ligar câmera'}
                    className={cn(
                      'grid h-10 w-10 place-items-center rounded-full border transition cursor-pointer',
                      media.cameraEnabled
                        ? 'border-zinc-700 bg-zinc-900/90 text-zinc-100 hover:bg-zinc-800'
                        : 'border-rose-500/50 bg-rose-600 text-white hover:bg-rose-500',
                    )}
                  >
                    {media.cameraEnabled ? <Camera size={17} /> : <CameraOff size={17} />}
                  </button>
                </div>
              </div>

              {/* Barra de Nível do Microfone */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Nível do microfone</span>
                  <span>{media.micEnabled ? `${media.audioLevel}%` : 'Mudo'}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-75"
                    style={{ width: `${media.micEnabled ? media.audioLevel : 0}%` }}
                  />
                </div>
              </div>

              {(media.devices.videos.length > 1 || media.devices.audios.length > 1) && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {media.devices.audios.length > 1 && (
                    <label className="block space-y-1">
                      <span className="text-[11px] text-zinc-400">Microfone</span>
                      <select
                        value={media.selectedAudioId}
                        onChange={(e) => {
                          media.setSelectedAudioId(e.target.value);
                          void media.startMedia(undefined, e.target.value);
                        }}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
                      >
                        {media.devices.audios.map((d, idx) => (
                          <option key={d.deviceId || idx} value={d.deviceId}>
                            {d.label || `Microfone ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {media.devices.videos.length > 1 && (
                    <label className="block space-y-1">
                      <span className="text-[11px] text-zinc-400">Câmera</span>
                      <select
                        value={media.selectedVideoId}
                        onChange={(e) => {
                          media.setSelectedVideoId(e.target.value);
                          void media.startMedia(e.target.value, undefined);
                        }}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200"
                      >
                        {media.devices.videos.map((d, idx) => (
                          <option key={d.deviceId || idx} value={d.deviceId}>
                            {d.label || `Câmera ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
              >
                <Play size={16} fill="currentColor" />
                <span>{submitting ? 'Preparando sala...' : 'Participar agora'}</span>
              </button>
            </section>
          </div>
        </form>
      </main>
    </div>
  );
}

export default LobbyPage;
