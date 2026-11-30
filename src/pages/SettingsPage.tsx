import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  FileText,
  Languages,
  LifeBuoy,
  MailCheck,
  Moon,
  Save,
  ShieldAlert,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import { useToast } from '../context/toastContext';
import {
  deleteUserAccount,
  exportUserData,
  sendVerificationEmail,
  updateProfile,
} from '../lib/api';
import { cn } from '../lib/cn';
import {
  deleteDemoAccount,
  exportDemoData,
  saveDemoProfile,
} from '../lib/demoStorage';
import { extractResumeFile } from '../lib/pdfExtract';
import { detectSensitivePii, maskSensitivePiiClient } from '../lib/piiCheck';

async function resizeAvatarFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível abrir a imagem selecionada.'));
      el.src = objectUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível no navegador.');

    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    const webp = canvas.toDataURL('image/webp', 0.85);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SettingsPage() {
  const { user, profile, health, loading, demoMode, refreshAuth, refreshProfile, logout } =
    useAuth();
  const { theme, locale, setTheme, setLocale, t } = usePreferences();
  const toast = useToast();
  const navigate = useNavigate();

  const [nomeDraft, setNomeDraft] = useState<string | null>(null);
  const [cargoDraft, setCargoDraft] = useState<string | null>(null);
  const [curriculoDraft, setCurriculoDraft] = useState<string | null>(null);
  const [avatarDraft, setAvatarDraft] = useState<string | null | undefined>(undefined);

  const [savingProfile, setSavingProfile] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const resumeInputRef = useRef<HTMLInputElement | null>(null);

  if (!loading && !user) {
    return <Navigate to="/login" replace />;
  }

  const nomeValue = nomeDraft ?? profile?.nome ?? user?.name ?? '';
  const cargoValue = cargoDraft ?? profile?.cargo_alvo ?? '';
  const curriculoValue = curriculoDraft ?? profile?.curriculo_padrao ?? '';
  const avatarValue =
    avatarDraft !== undefined ? avatarDraft : (profile?.avatar_url ?? user?.image ?? null);

  const piiWarning = detectSensitivePii(curriculoValue);

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeAvatarFile(file);
      setAvatarDraft(dataUrl);
      toast.info('Foto pronta. Clique em "Salvar perfil" para confirmar.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao processar foto.');
    } finally {
      e.target.value = '';
    }
  };

  const handleResumeImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReadingFile(true);
    try {
      const result = await extractResumeFile(file);
      setCurriculoDraft(result.text);
      toast.success(
        result.pages
          ? `PDF lido localmente (${result.pages} página${result.pages > 1 ? 's' : ''}).`
          : 'Arquivo importado.',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao ler currículo.');
    } finally {
      setReadingFile(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const sanitizedResume = maskSensitivePiiClient(curriculoValue);
      if (sanitizedResume !== curriculoValue) {
        setCurriculoDraft(sanitizedResume);
      }

      const payload = {
        nome: nomeValue.trim() || user?.name || 'Candidato',
        cargo_alvo: cargoValue.trim() || null,
        curriculo_padrao: sanitizedResume.trim() || null,
        ...(avatarDraft !== undefined ? { avatar_url: avatarDraft } : {}),
      };

      if (demoMode) {
        saveDemoProfile(payload);
        await refreshAuth();
      } else {
        await updateProfile(payload);
        await Promise.all([refreshProfile(), refreshAuth()]);
      }
      setAvatarDraft(undefined);
      toast.success('Configurações de perfil salvas!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível salvar perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user?.email) return;
    setSendingVerification(true);
    try {
      await sendVerificationEmail(user.email);
      toast.success(
        health?.emailVerification
          ? 'Link de verificação enviado para o seu e-mail.'
          : 'Token gerado no servidor (configure RESEND_API_KEY para disparo automático).',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao solicitar verificação.');
    } finally {
      setSendingVerification(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const data = demoMode ? exportDemoData() : await exportUserData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `entrevistai-dados-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Exportação JSON concluída!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao exportar dados.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    const clean = deleteConfirm.trim().toUpperCase();
    if (clean !== 'EXCLUIR' && clean !== 'DELETE') {
      toast.error('Digite EXCLUIR para confirmar.');
      return;
    }
    setDeletingAccount(true);
    try {
      if (demoMode) {
        deleteDemoAccount();
        await logout();
      } else {
        await deleteUserAccount(clean);
        await refreshAuth();
      }
      toast.success('Conta e histórico excluídos definitivamente.');
      navigate('/');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível excluir a conta.');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-5 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('Configurações')}</h1>
            <p className="text-sm text-[#9ca3af]">
              Gerencie perfil, aparência, idioma, currículo padrão e privacidade (LGPD).
            </p>
          </div>
          <Link
            to="/suporte"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2b2f38] bg-[#16181c] px-3.5 py-2 text-xs font-medium text-[#e5e7eb] hover:bg-[#1c1f24]"
          >
            <LifeBuoy size={14} />
            {t('Suporte')}
          </Link>
        </div>

        {/* Aparência & Idioma */}
        <section className="rounded-xl border border-[#262930] bg-[#16181c] p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-semibold">Aparência e Idioma</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <span className="text-xs text-[#9ca3af]">Tema da interface</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 rounded-lg border py-2 text-xs font-medium cursor-pointer',
                    theme === 'dark'
                      ? 'border-[#f3f4f6] bg-[#1c1f24] text-[#f3f4f6]'
                      : 'border-[#262930] bg-[#0f1012] text-[#9ca3af]',
                  )}
                >
                  <Moon size={14} />
                  Escuro
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={cn(
                    'inline-flex items-center justify-center gap-2 rounded-lg border py-2 text-xs font-medium cursor-pointer',
                    theme === 'light'
                      ? 'border-[#f3f4f6] bg-[#1c1f24] text-[#f3f4f6]'
                      : 'border-[#262930] bg-[#0f1012] text-[#9ca3af]',
                  )}
                >
                  <Sun size={14} />
                  Claro
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs text-[#9ca3af] flex items-center gap-1.5">
                <Languages size={13} />
                Idioma da interface
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLocale('pt')}
                  className={cn(
                    'rounded-lg border py-2 text-xs font-medium cursor-pointer',
                    locale === 'pt'
                      ? 'border-[#f3f4f6] bg-[#1c1f24] text-[#f3f4f6]'
                      : 'border-[#262930] bg-[#0f1012] text-[#9ca3af]',
                  )}
                >
                  Português (BR)
                </button>
                <button
                  type="button"
                  onClick={() => setLocale('en')}
                  className={cn(
                    'rounded-lg border py-2 text-xs font-medium cursor-pointer',
                    locale === 'en'
                      ? 'border-[#f3f4f6] bg-[#1c1f24] text-[#f3f4f6]'
                      : 'border-[#262930] bg-[#0f1012] text-[#9ca3af]',
                  )}
                >
                  English
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Perfil, Foto, Verificação de E-mail e Currículo */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-[#262930] bg-[#16181c] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#22252b] pb-5">
            <div className="flex items-center gap-4">
              {avatarValue ? (
                <img
                  src={avatarValue}
                  alt={nomeValue}
                  className="h-16 w-16 rounded-full object-cover border border-[#343842]"
                />
              ) : (
                <div className="grid h-16 w-16 place-items-center rounded-full bg-[#24272f] text-lg font-semibold text-[#f3f4f6]">
                  {(nomeValue || 'C').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="space-y-1.5">
                <p className="text-sm font-semibold">Foto de perfil</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-3 py-1.5 text-xs font-medium text-[#e5e7eb] hover:bg-[#23272e] cursor-pointer"
                  >
                    <Camera size={13} />
                    Enviar foto
                  </button>
                  {avatarValue && (
                    <button
                      type="button"
                      onClick={() => setAvatarDraft(null)}
                      className="rounded-lg border border-[#262930] px-3 py-1.5 text-xs text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer"
                    >
                      Remover
                    </button>
                  )}
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleAvatarUpload(e)}
                    className="hidden"
                  />
                </div>
              </div>
            </div>

            {!demoMode && user && (
              <div className="flex flex-col items-start sm:items-end gap-1.5">
                {user.emailVerified ? (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
                    <CheckCircle2 size={13} />
                    E-mail verificado
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
                      <MailCheck size={13} />
                      E-mail não verificado
                    </span>
                    <button
                      type="button"
                      disabled={sendingVerification}
                      onClick={() => void handleResendVerification()}
                      className="rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-3 py-1 text-xs font-medium text-[#e5e7eb] hover:bg-[#23272e] cursor-pointer"
                    >
                      {sendingVerification ? 'Enviando...' : 'Verificar e-mail'}
                    </button>
                  </div>
                )}
                <span className="text-[11px] text-[#6b7280]">{user.email}</span>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#d1d5db]">Nome</span>
              <input
                type="text"
                required
                value={nomeValue}
                onChange={(e) => setNomeDraft(e.target.value)}
                className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3.5 py-2 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#d1d5db]">Cargo alvo</span>
              <input
                type="text"
                value={cargoValue}
                onChange={(e) => setCargoDraft(e.target.value)}
                placeholder="Ex.: Desenvolvedor Full-Stack Júnior"
                className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3.5 py-2 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#d1d5db] flex items-center gap-1.5">
                <FileText size={14} className="text-[#9ca3af]" />
                Currículo padrão (PDF extraído localmente ou texto)
              </span>
              <button
                type="button"
                disabled={readingFile}
                onClick={() => resumeInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e5e7eb] hover:text-white cursor-pointer"
              >
                <Upload size={13} />
                {readingFile ? 'Lendo PDF...' : 'Importar .pdf / .txt / .md'}
              </button>
              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                onChange={(e) => void handleResumeImport(e)}
                className="hidden"
              />
            </div>

            {piiWarning && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert size={14} />
                  Detectamos {piiWarning.kinds.includes('cpf') ? 'CPF' : 'cartão'} no texto. Pela
                  LGPD, recomendamos remover antes de enviar.
                </span>
                <button
                  type="button"
                  onClick={() => setCurriculoDraft(maskSensitivePiiClient(curriculoValue))}
                  className="rounded-md border border-amber-500/40 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  Mascarar agora
                </button>
              </div>
            )}

            <textarea
              rows={6}
              value={curriculoValue}
              onChange={(e) => setCurriculoDraft(e.target.value)}
              placeholder="Cole seu currículo ou importe um arquivo PDF..."
              className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3.5 py-2.5 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af] resize-y"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              <Save size={14} />
              {savingProfile ? 'Salvando...' : 'Salvar perfil'}
            </button>
          </div>
        </form>

        {/* Privacidade & LGPD */}
        <section className="rounded-xl border border-[#262930] bg-[#16181c] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Privacidade e Dados (LGPD)</h2>
              <p className="text-xs text-[#9ca3af]">
                {profile?.terms_accepted_at
                  ? `Termos v${profile.terms_version ?? '2026-11'} aceitos em ${new Date(profile.terms_accepted_at).toLocaleDateString('pt-BR')}.`
                  : 'Aceite dos termos registrado no seu próximo acesso.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <Link to="/termos" className="underline text-[#d1d5db]">
                Termos
              </Link>
              <Link to="/privacidade" className="underline text-[#d1d5db]">
                Privacidade
              </Link>
              <Link to="/diretrizes" className="underline text-[#d1d5db]">
                Diretrizes
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#22252b] pt-4">
            <div className="text-xs text-[#9ca3af]">
              Baixe uma cópia estruturada do seu perfil, simulações e avaliações (Art. 18, LGPD).
            </div>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportJson()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-3.5 py-2 text-xs font-medium text-[#e5e7eb] hover:bg-[#23272e] cursor-pointer"
            >
              <Download size={14} />
              {exporting ? 'Exportando...' : 'Exportar meus dados (JSON)'}
            </button>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={17} className="mt-0.5 shrink-0 text-rose-400" />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-rose-200">Excluir conta definitivamente</p>
                <p className="text-[#9ca3af]">
                  Remove permanentemente sua conta, currículo salvo, histórico e relatórios. Esta
                  ação não pode ser desfeita (Art. 18, VI da LGPD).
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder='Digite EXCLUIR para confirmar'
                aria-label="Confirmar exclusão digitando EXCLUIR"
                className="flex-1 rounded-lg border border-rose-500/30 bg-[#0f1012] px-3 py-2 font-mono text-xs text-[#f3f4f6] outline-none"
              />
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => void handleDeleteAccount()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 size={14} />
                {deletingAccount ? 'Excluindo...' : 'Excluir minha conta'}
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default SettingsPage;
