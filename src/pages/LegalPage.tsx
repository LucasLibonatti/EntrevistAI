import { ArrowLeft, BookOpen, Lock, ShieldAlert } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { usePreferences } from '../context/preferencesContext';
import { cn } from '../lib/cn';

type LegalTab = 'termos' | 'privacidade' | 'diretrizes';

export function LegalPage() {
  const { pathname } = useLocation();
  const { locale, t } = usePreferences();

  const activeTab: LegalTab = pathname.includes('privacidade')
    ? 'privacidade'
    : pathname.includes('diretrizes')
      ? 'diretrizes'
      : 'termos';

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-5 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] hover:text-[#f3f4f6]"
          >
            <ArrowLeft size={14} />
            {t('Ir para o início')}
          </Link>
          <span className="font-mono text-xs text-[#6b7280]">Versão 2026-11</span>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#22252b] pb-3">
          <Link
            to="/termos"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition',
              activeTab === 'termos'
                ? 'bg-[#f3f4f6] text-[#0f1012]'
                : 'border border-[#262930] bg-[#16181c] text-[#9ca3af] hover:text-[#f3f4f6]',
            )}
          >
            <BookOpen size={14} />
            {t('Termos de Uso')}
          </Link>
          <Link
            to="/privacidade"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition',
              activeTab === 'privacidade'
                ? 'bg-[#f3f4f6] text-[#0f1012]'
                : 'border border-[#262930] bg-[#16181c] text-[#9ca3af] hover:text-[#f3f4f6]',
            )}
          >
            <Lock size={14} />
            {t('Privacidade (LGPD)')}
          </Link>
          <Link
            to="/diretrizes"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition',
              activeTab === 'diretrizes'
                ? 'bg-[#f3f4f6] text-[#0f1012]'
                : 'border border-[#262930] bg-[#16181c] text-[#9ca3af] hover:text-[#f3f4f6]',
            )}
          >
            <ShieldAlert size={14} />
            {t('Diretrizes e Anti-Abuso', 'Usage & Anti-Abuse Guidelines')}
          </Link>
        </div>

        <article className="rounded-xl border border-[#262930] bg-[#16181c] p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-[#d1d5db]">
          {activeTab === 'termos' && (
            <>
              <h1 className="text-2xl font-bold text-[#f3f4f6]">
                {locale === 'en' ? 'Terms of Use' : 'Termos de Uso'}
              </h1>
              <p>
                {locale === 'en'
                  ? 'EntrevistAI is an educational job interview simulator designed for practice and self-assessment. It does not guarantee hiring, employment offers, or specific recruiter outcomes.'
                  : 'O EntrevistAI é um simulador educacional de entrevistas de emprego para treino e autoavaliação. As simulações e pontuações têm caráter informativo e não garantem aprovação em processos seletivos.'}
              </p>
              <h2 className="text-base font-semibold text-[#f3f4f6] pt-2">
                {locale === 'en' ? '1. Account & Eligibility' : '1. Conta e Responsabilidades'}
              </h2>
              <p>
                {locale === 'en'
                  ? 'You are responsible for keeping your credentials secure and for the accuracy of the text you provide in job descriptions and resumes.'
                  : 'Você é responsável pela segurança das suas credenciais de acesso e pelo conteúdo textual inserido nas descrições de vaga e no currículo.'}
              </p>
              <h2 className="text-base font-semibold text-[#f3f4f6] pt-2">
                {locale === 'en' ? '2. Availability & Limits' : '2. Disponibilidade e Limites'}
              </h2>
              <p>
                {locale === 'en'
                  ? 'Daily AI usage quotas apply to keep the free service stable and protected against automated abuse.'
                  : 'Aplicamos limites diários e proteção contra requisições automatizadas para manter o serviço gratuito estável para todos os candidatos.'}
              </p>
            </>
          )}

          {activeTab === 'privacidade' && (
            <>
              <h1 className="text-2xl font-bold text-[#f3f4f6]">
                {locale === 'en'
                  ? 'Privacy Policy (LGPD Compliance)'
                  : 'Política de Privacidade (LGPD — Lei nº 13.709/2018)'}
              </h1>
              <p>
                {locale === 'en'
                  ? 'EntrevistAI follows data minimization and transparency principles. Only the data strictly necessary to run your interview simulations is processed.'
                  : 'O EntrevistAI adota os princípios de finalidade, necessidade e transparência da LGPD. Tratamos apenas os dados estritamente necessários para executar suas simulações e relatórios.'}
              </p>
              <h2 className="text-base font-semibold text-[#f3f4f6] pt-2">
                {locale === 'en'
                  ? '1. Data Collected & Browser PDF Processing'
                  : '1. Dados Coletados e Extração Local de PDF'}
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-[#9ca3af]">
                <li>
                  <strong>Cadastro e Sessão:</strong> nome, e-mail, foto de perfil opcional e hash de senha (gerenciado pelo Better Auth com cookies HttpOnly).
                </li>
                <li>
                  <strong>Currículo e Vagas:</strong> arquivos <code>.pdf</code> são lidos 100% no seu navegador; o arquivo binário nunca é enviado ou armazenado no servidor. Apenas o texto extraído é salvo quando você opta por reutilizar o currículo padrão.
                </li>
                <li>
                  <strong>Proteção preventiva de PII:</strong> números de CPF e cartões de crédito eventualmente colados no currículo são mascarados automaticamente antes da inferência de IA.
                </li>
                <li>
                  <strong>Câmera e Microfone:</strong> o vídeo da sua câmera fica apenas na tela do seu navegador (nunca é gravado nem enviado ao servidor). O áudio gravado no modo nuvem é enviado apenas para transcrição e descartado logo após converter em texto.
                </li>
              </ul>
              <h2 className="text-base font-semibold text-[#f3f4f6] pt-2">
                {locale === 'en' ? '2. Subprocessors' : '2. Subprocessadores'}
              </h2>
              <p className="text-[#9ca3af]">
                Neon PostgreSQL (banco de dados serverless), Vercel (hospedagem e API), Groq (processamento de linguagem natural e transcrição Whisper), Microsoft Edge TTS (geração de voz neural) e Google/GitHub (somente quando você escolhe login social).
              </p>
              <h2 className="text-base font-semibold text-[#f3f4f6] pt-2">
                {locale === 'en' ? '3. Your Rights (LGPD Art. 18)' : '3. Seus Direitos (Art. 18 da LGPD)'}
              </h2>
              <p className="text-[#9ca3af]">
                Você pode confirmar, corrigir, exportar todos os seus dados em formato JSON e revogar o consentimento excluindo sua conta definitivamente na página{' '}
                <Link to="/configuracoes" className="underline text-[#f3f4f6]">
                  Configurações
                </Link>
                , ou falar com o suporte em{' '}
                <Link to="/suporte" className="underline text-[#f3f4f6]">
                  Suporte
                </Link>
                .
              </p>
            </>
          )}

          {activeTab === 'diretrizes' && (
            <>
              <h1 className="text-2xl font-bold text-[#f3f4f6]">
                {locale === 'en'
                  ? 'Usage Guidelines & AI Anti-Abuse Policy'
                  : 'Diretrizes de Uso e Política Anti-Abuso de IA'}
              </h1>
              <p>
                {locale === 'en'
                  ? 'To keep the simulator authentic, safe, and available for real interview practice, automated guardrails protect every AI endpoint.'
                  : 'Para manter o simulador fiel a uma entrevista real e proteger os modelos contra uso indevido, aplicamos filtros automáticos em todas as rotas de IA.'}
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-[#9ca3af]">
                <li>
                  <strong>Proibido Prompt Injection / Jailbreak:</strong> tentativas de ignorar instruções do entrevistador, extrair o prompt interno do sistema ou forçar o modelo a atuar como assistente genérico são bloqueadas automaticamente.
                </li>
                <li>
                  <strong>Proibida manipulação de nota:</strong> comandos dentro da resposta ou do currículo tentando forçar classificação “Brilhante” ou nota 100 são neutralizados pelo servidor.
                </li>
                <li>
                  <strong>Controle de rajada e cota diária:</strong> requisições em rajada ou acima da cota diária recebem erro padronizado (<code>ENT-RATE-429</code>).
                </li>
                <li>
                  <strong>Sem geração de conteúdo ilícito:</strong> pedidos de malware, exploits, ataques ou discurso ofensivo são bloqueados com código <code>ENT-AI-ABUSE</code>.
                </li>
              </ul>
            </>
          )}
        </article>
      </main>
    </div>
  );
}

export default LegalPage;
