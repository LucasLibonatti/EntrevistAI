import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CameraOff,
  FileText,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import { useToast } from '../context/toastContext';
import { useMediaPreview } from '../hooks/useMediaPreview';
import { ApiError, createInterview } from '../lib/api';
import { cn } from '../lib/cn';
import { createDemoInterview } from '../lib/demoStorage';
import { extractResumeFile } from '../lib/pdfExtract';
import { detectSensitivePii, maskSensitivePiiClient } from '../lib/piiCheck';
import type { PersonaId, SeniorityLevel } from '../types/interview';

const SAMPLE_JOB_DESCRIPTION = `Desenvolvedor(a) Full-Stack Júnior (React + TypeScript + Node/SQL)
Requisitos:
- Experiência com React, TypeScript, consumo de APIs REST e Git/GitHub.
- Conhecimento em banco de dados relacional (PostgreSQL / SQL) e modelagem básica.
- Boa comunicação para explicar decisões técnicas, trabalhar em equipe e investigar bugs.
Diferenciais:
- Projetos em produção com testes automatizados e boas práticas de segurança.`;

const SAMPLE_RESUME = `Ana Souza, Desenvolvedora Full-Stack Júnior.
Experiência prática em projetos web com React, TypeScript, Node.js, PostgreSQL, APIs REST e Git/GitHub.
Projetos principais:
1. StudyFlow: plataforma web de estudos com autenticação segura, banco relacional PostgreSQL e testes automatizados.
2. BookRadar: aplicação web de recomendação de leitura com backend serverless e integração com APIs de catálogo.`;

export function LobbyPage() {
  const { user, profile, interviewers, loading, demoMode, refreshProfile } = useAuth();
  const { t } = usePreferences();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialPersona = (() => {
    const raw = searchParams.get('persona');
    if (raw === 'calmo' || raw === 'curioso' || raw === 'desafiador' || raw === 'provocador') {
      return raw;
    }
    return 'calmo';
  })();

  const [selectedPersona, setSelectedPersona] = useState<PersonaId>(initialPersona);
  const [empresaVaga, setEmpresaVaga] = useState('');
  const [nivel, setNivel] = useState<SeniorityLevel>('junior');
  const [descricaoVaga, setDescricaoVaga] = useState('');
  const [curriculoDraft, setCurriculoDraft] = useState<string | null>(null);
  const [salvarPadrao, setSalvarPadrao] = useState(true);
  const [readingFile, setReadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const curriculoUsado = curriculoDraft ?? profile?.curriculo_padrao ?? '';
  const piiWarning = detectSensitivePii(curriculoUsado);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const media = useMediaPreview({ autoStart: true });

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== media.stream) {
      el.srcObject = media.stream;
    }
  }, [media.stream]);

  if (!loading && !user) {
    return <Navigate to="/login" replace />;
  }

  const handleLoadExample = () => {
    if (!empresaVaga.trim()) setEmpresaVaga('Desenvolvedor Full-Stack Júnior (Empresa Tech)');
    setNivel('junior');
    setDescricaoVaga(SAMPLE_JOB_DESCRIPTION);
    if (!curriculoUsado.trim()) setCurriculoDraft(SAMPLE_RESUME);
  };

  const handleImportResumeFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReadingFile(true);
    try {
      const result = await extractResumeFile(file);
      setCurriculoDraft(result.text);
      setError(null);
      toast.success(
        result.pages
          ? `PDF lido localmente (${result.pages} página${result.pages > 1 ? 's' : ''}).`
          : 'Currículo importado com sucesso.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível ler o arquivo selecionado.');
    } finally {
      setReadingFile(false);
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

    const sanitizedResume = maskSensitivePiiClient(curriculoUsado.trim());
    const payload = {
      interviewer_id: selectedPersona,
      empresa_vaga: empresaVaga.trim(),
      nivel,
      descricao_vaga: descricaoVaga.trim(),
      curriculo_usado: sanitizedResume,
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
      const code = err instanceof ApiError ? ` (${err.code})` : '';
      setError(
        (err instanceof Error ? err.message : 'Erro ao iniciar a sala de entrevista.') + code,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {t('Preparar entrevista')}
            </h1>
            <p className="text-sm text-[#9ca3af]">
              {t('Escolha o estilo de entrevista, cole a vaga e confira seu áudio.')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadExample}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#2b2f38] bg-[#16181c] px-3.5 py-2 text-xs font-medium text-[#e5e7eb] transition hover:border-[#343842] hover:bg-[#1c1f24] cursor-pointer"
          >
            <FileText size={14} className="text-[#9ca3af]" />
            {t('Preencher exemplo')}
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleStartInterview} className="grid gap-6 lg:grid-cols-12">
          {/* Coluna Esquerda: Entrevistador + Vaga + Currículo */}
          <div className="lg:col-span-7 space-y-6">
            <section className="space-y-3">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-[#9ca3af]">
                {t('1. Entrevistador')}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {interviewers.map((persona) => {
                  const selected = persona.id === selectedPersona;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedPersona(persona.id)}
                      className={cn(
                        'text-left rounded-xl border p-4 transition cursor-pointer space-y-2',
                        selected
                          ? 'border-[#a2efd6] bg-[#192b2b]'
                          : 'border-[#262930] bg-[#16181c] hover:border-[#353942]',
                      )}
                    >
                      <img
                        src={
                          persona.id === 'provocador'
                            ? '/entrevistadores/Provocador.webp'
                            : `/entrevistadores/${persona.id}.jpg`
                        }
                        alt=""
                        className="aspect-[2.6/1] w-full rounded-lg object-cover object-[50%_30%]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#f3f4f6]">{persona.nome}</span>
                        <div
                          className="flex items-center gap-1.5"
                          title={`Pressão ${persona.nivel_pressao} de 4`}
                        >
                          <div className="flex items-center gap-0.5" aria-hidden="true">
                            {[1, 2, 3, 4].map((step) => (
                              <span
                                key={step}
                                className={cn(
                                  'h-2 w-1 rounded-xs',
                                  step <= persona.nivel_pressao ? 'bg-[#f3f4f6]' : 'bg-[#2a2e37]',
                                )}
                              />
                            ))}
                          </div>
                          <span className="font-mono text-[10px] text-[#9ca3af]">
                            {persona.nivel_pressao}/4
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-400">
                        {persona.titulo} · Avatar 3D
                      </p>
                      <p className="text-xs leading-relaxed text-[#9ca3af]">{persona.descricao}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-[#262930] bg-[#16181c] p-5 space-y-4">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-[#9ca3af]">
                {t('2. Vaga e currículo')}
              </h2>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="sm:col-span-2 block space-y-1.5">
                  <span className="text-xs font-medium text-[#d1d5db]">
                    {t('Empresa e cargo')}
                  </span>
                  <input
                    type="text"
                    required
                    value={empresaVaga}
                    onChange={(e) => setEmpresaVaga(e.target.value)}
                    placeholder="Ex.: Desenvolvedor Júnior na Empresa Tech"
                    className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3.5 py-2.5 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#d1d5db]">{t('Nível')}</span>
                  <select
                    value={nivel}
                    onChange={(e) => setNivel(e.target.value as SeniorityLevel)}
                    className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-2.5 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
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
                <span className="text-xs font-medium text-[#d1d5db]">
                  {t('Descrição da vaga')}
                </span>
                <textarea
                  required
                  rows={4}
                  value={descricaoVaga}
                  onChange={(e) => setDescricaoVaga(e.target.value)}
                  placeholder="Cole os requisitos, responsabilidades e tecnologias da vaga..."
                  className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3.5 py-2.5 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af] resize-y"
                />
              </label>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#d1d5db] flex items-center gap-1.5">
                    <FileText size={14} className="text-[#9ca3af]" />
                    {t('Seu currículo (.pdf, .txt ou texto)')}
                  </span>
                  <button
                    type="button"
                    disabled={readingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#e5e7eb] hover:text-white cursor-pointer"
                  >
                    <Upload size={13} />
                    {readingFile ? t('Lendo PDF...') : t('Importar PDF / TXT / MD')}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                    onChange={(e) => void handleImportResumeFile(e)}
                    className="hidden"
                  />
                </div>

                {piiWarning && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldAlert size={14} />
                      CPF ou cartão detectado no texto (será mascarado automaticamente pela LGPD).
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurriculoDraft(maskSensitivePiiClient(curriculoUsado))}
                      className="rounded-md border border-amber-500/40 px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                    >
                      Mascarar agora
                    </button>
                  </div>
                )}

                <textarea
                  required
                  rows={5}
                  value={curriculoUsado}
                  onChange={(e) => setCurriculoDraft(e.target.value)}
                  placeholder="Cole seu resumo, experiências, projetos e tecnologias ou importe seu PDF..."
                  className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3.5 py-2.5 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af] resize-y"
                />
                <div className="flex flex-col gap-1">
                  <label className="inline-flex items-center gap-2 pt-1 text-xs text-[#9ca3af] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={salvarPadrao}
                      onChange={(e) => setSalvarPadrao(e.target.checked)}
                      className="rounded border-[#2b2f38] bg-[#0f1012] accent-[#f3f4f6]"
                    />
                    {t('Salvar como currículo padrão para próximas simulações')}
                  </label>
                  <p className="text-[11px] text-[#6b7280]">
                    Privacidade LGPD: arquivos PDF são lidos localmente no navegador e nunca são armazenados.
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Coluna Direita: Câmera e Microfone */}
          <div className="lg:col-span-5 space-y-4">
            <section className="rounded-xl border border-[#262930] bg-[#16181c] p-5 space-y-4 sticky top-20">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-[#9ca3af]">
                  {t('3. Câmera e microfone')}
                </h2>
                <button
                  type="button"
                  onClick={() => void media.startMedia()}
                  disabled={media.isInitializing}
                  className="inline-flex items-center gap-1 text-xs text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer"
                >
                  <RefreshCw size={13} className={media.isInitializing ? 'animate-spin' : ''} />
                  {t('Recarregar')}
                </button>
              </div>

              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#262930] bg-[#111214]">
                {media.stream && media.cameraEnabled ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-full w-full object-cover scale-x-[-1]"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-[#6b7280] p-4 text-center">
                    <CameraOff size={26} />
                    <span className="text-xs">
                      {media.permissionError ?? t('Câmera desligada')}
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
                        ? 'border-[#2d313a] bg-[#1c1f24]/90 text-[#f3f4f6] hover:bg-[#252932]'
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
                        ? 'border-[#2d313a] bg-[#1c1f24]/90 text-[#f3f4f6] hover:bg-[#252932]'
                        : 'border-rose-500/50 bg-rose-600 text-white hover:bg-rose-500',
                    )}
                  >
                    {media.cameraEnabled ? <Camera size={17} /> : <CameraOff size={17} />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#9ca3af]">
                  <span>{t('Nível do microfone')}</span>
                  <span className="font-mono">
                    {media.micEnabled ? `${media.audioLevel}%` : t('Mudo')}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262930]">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${media.micEnabled ? media.audioLevel : 0}%` }}
                  />
                </div>
              </div>

              {(media.devices.videos.length > 1 || media.devices.audios.length > 1) && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {media.devices.audios.length > 1 && (
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#9ca3af]">Microfone</span>
                      <select
                        value={media.selectedAudioId}
                        onChange={(e) => {
                          media.setSelectedAudioId(e.target.value);
                          void media.startMedia(undefined, e.target.value);
                        }}
                        className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-2.5 py-1.5 text-xs text-[#f3f4f6]"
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
                      <span className="text-[11px] text-[#9ca3af]">Câmera</span>
                      <select
                        value={media.selectedVideoId}
                        onChange={(e) => {
                          media.setSelectedVideoId(e.target.value);
                          void media.startMedia(e.target.value, undefined);
                        }}
                        className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-2.5 py-1.5 text-xs text-[#f3f4f6]"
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
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#f3f4f6] px-5 py-3 text-sm font-semibold text-[#0f1012] transition hover:bg-white disabled:opacity-50 cursor-pointer"
              >
                <Play size={15} fill="currentColor" />
                <span>{submitting ? t('Preparando sala...') : t('Entrar na sala')}</span>
              </button>
            </section>
          </div>
        </form>
      </main>
    </div>
  );
}

export default LobbyPage;
