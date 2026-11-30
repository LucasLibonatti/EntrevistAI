import { useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import { useToast } from '../context/toastContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { acceptLegalConsent } from '../lib/api';
import { acceptDemoConsent } from '../lib/demoStorage';

const CURRENT_TERMS_VERSION = '2026-11';
const EXEMPT_ROUTES = new Set(['/termos', '/privacidade', '/diretrizes', '/suporte']);

export function ConsentGate() {
  const { user, profile, health, loading, demoMode, refreshProfile, logout } = useAuth();
  const { t } = usePreferences();
  const toast = useToast();
  const location = useLocation();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);

  const requiredVersion = health?.termsVersion || CURRENT_TERMS_VERSION;
  const needsConsent =
    !loading &&
    Boolean(user) &&
    Boolean(profile) &&
    profile?.terms_version !== requiredVersion &&
    !EXEMPT_ROUTES.has(location.pathname);

  useFocusTrap(needsConsent, dialogRef, () => {});

  if (!needsConsent) return null;

  const handleAccept = async () => {
    if (!checked || saving) return;
    setSaving(true);
    try {
      if (demoMode) {
        acceptDemoConsent(requiredVersion);
      } else {
        await acceptLegalConsent(requiredVersion);
      }
      await refreshProfile();
      toast.success(
        t('Termos aceitos com sucesso.', 'Legal terms accepted.'),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível salvar o aceite.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-gate-title"
      className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg rounded-xl border border-[#262930] bg-[#16181c] p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center gap-2.5 text-[#f3f4f6]">
          <div className="grid h-9 w-9 place-items-center rounded-lg border border-[#2b2f38] bg-[#1c1f24] text-emerald-400">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h2 id="consent-gate-title" className="text-base font-semibold">
              {t('Privacidade, LGPD e Diretrizes de Uso', 'Privacy, LGPD & Usage Guidelines')}
            </h2>
            <p className="font-mono text-[11px] text-[#9ca3af]">Versão {requiredVersion}</p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs leading-relaxed text-[#d1d5db]">
          <p>
            {t(
              'Para continuar usando o EntrevistAI, confirme que leu e concorda com o tratamento dos seus dados conforme a LGPD (Lei nº 13.709/2018):',
              'To continue using EntrevistAI, please confirm that you agree to our data processing terms:',
            )}
          </p>
          <ul className="list-disc pl-4 space-y-1 text-[#9ca3af]">
            <li>
              {t(
                'Arquivos PDF são lidos apenas no seu navegador; guardamos somente o texto editado do currículo e o histórico das simulações.',
                'PDF files are parsed locally in your browser; we only store extracted text and session history.',
              )}
            </li>
            <li>
              {t(
                'Subprocessadores utilizados: Neon (banco de dados), Vercel (hospedagem), Groq (LLM e transcrição de voz) e Microsoft Edge TTS (áudio das perguntas).',
                'Subprocessors: Neon (database), Vercel (hosting), Groq (LLM & speech transcription), and Microsoft Edge TTS (voice).',
              )}
            </li>
            <li>
              {t(
                'Você pode exportar seus dados em JSON ou excluir sua conta definitivamente a qualquer momento em Configurações.',
                'You can export your data as JSON or permanently delete your account anytime in Settings.',
              )}
            </li>
          </ul>
        </div>

        <label className="flex items-start gap-2.5 rounded-lg border border-[#262930] bg-[#0f1012] p-3 text-xs text-[#d1d5db] cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 rounded border-[#2b2f38] accent-[#f3f4f6]"
          />
          <span>
            {t('Li e aceito os ', 'I read and agree to the ')}
            <Link to="/termos" target="_blank" className="underline text-[#f3f4f6]">
              {t('Termos de Uso')}
            </Link>
            , a{' '}
            <Link to="/privacidade" target="_blank" className="underline text-[#f3f4f6]">
              {t('Privacidade (LGPD)')}
            </Link>{' '}
            e as{' '}
            <Link to="/diretrizes" target="_blank" className="underline text-[#f3f4f6]">
              {t('Diretrizes')}
            </Link>
            .
          </span>
        </label>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-3.5 py-2 text-xs font-medium text-[#e5e7eb] hover:bg-[#23272e] cursor-pointer"
          >
            {t('Sair')}
          </button>
          <button
            type="button"
            disabled={!checked || saving}
            onClick={() => void handleAccept()}
            className="rounded-lg bg-[#f3f4f6] px-4 py-2 text-xs font-semibold text-[#0f1012] hover:bg-white disabled:opacity-45 cursor-pointer"
          >
            {saving
              ? t('Processando...')
              : t('Aceitar e continuar', 'Accept and continue')}
          </button>
        </div>
      </div>
    </div>
  );
}
