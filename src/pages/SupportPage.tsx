import { useState, type FormEvent } from 'react';
import { CheckCircle2, ExternalLink, LifeBuoy, Send } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/authContext';
import { usePreferences } from '../context/preferencesContext';
import { useToast } from '../context/toastContext';
import { submitSupportTicket } from '../lib/api';

const FAQ_ITEMS = [
  {
    q: 'O microfone ou a voz do entrevistador não funcionam no navegador.',
    a: 'Confira se a permissão de microfone está liberada no cadeado da barra de endereços e tente alternar entre "Voz: Nuvem" e "Voz: Navegador" na barra inferior da sala.',
  },
  {
    q: 'Como funciona o envio de currículo em PDF?',
    a: 'O arquivo .pdf é lido diretamente no seu navegador para extrair apenas o texto. O arquivo original não é enviado nem salvo em servidores (LGPD).',
  },
  {
    q: 'Como faço para exportar ou apagar todos os meus dados?',
    a: 'Acesse Configurações no topo da tela. Lá há um botão para baixar seus dados em JSON e uma seção para excluir sua conta definitivamente.',
  },
];

export function SupportPage() {
  const { user } = useAuth();
  const { t } = usePreferences();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(user?.email && !user.email.endsWith('.local') ? user.email : '');
  const [category, setCategory] = useState<'bug' | 'duvida' | 'lgpd' | 'abuso' | 'conta'>(
    searchParams.get('erro') ? 'bug' : 'duvida',
  );
  const [subject, setSubject] = useState('');
  const [errorCode, setErrorCode] = useState(searchParams.get('erro') || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [protocol, setProtocol] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await submitSupportTicket({
        email: email.trim(),
        category,
        subject: subject.trim(),
        message: message.trim(),
        error_code: errorCode.trim() || undefined,
      });
      setProtocol(res.protocol);
      setSubject('');
      setMessage('');
      toast.success(`Chamado registrado: ${res.protocol}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao enviar solicitação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f1012] text-[#f3f4f6]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-5 py-8 space-y-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <LifeBuoy size={22} className="text-[#9ca3af]" />
            {t('Suporte ao Cliente', 'Customer Support')}
          </h1>
          <p className="text-sm text-[#9ca3af]">
            {t(
              'Reporte falhas, tire dúvidas ou envie solicitações de privacidade (LGPD).',
              'Report bugs, ask questions, or submit privacy requests.',
            )}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-7 rounded-xl border border-[#262930] bg-[#16181c] p-6 space-y-5">
            <h2 className="text-base font-semibold">
              {t('Abrir solicitação', 'Open support request')}
            </h2>

            {protocol ? (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2 text-sm">
                <p className="flex items-center gap-2 font-semibold text-emerald-300">
                  <CheckCircle2 size={17} />
                  Solicitação recebida
                </p>
                <p className="text-xs text-[#d1d5db]">
                  Seu protocolo de atendimento é{' '}
                  <strong className="font-mono text-[#f3f4f6]">{protocol}</strong>. Guarde este
                  código para referência.
                </p>
                <button
                  type="button"
                  onClick={() => setProtocol(null)}
                  className="rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-3 py-1.5 text-xs font-medium text-[#e5e7eb] cursor-pointer"
                >
                  Enviar outra mensagem
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {formError && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                    {formError}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#d1d5db]">E-mail para retorno</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-2 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#d1d5db]">Categoria</span>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(
                          e.target.value as 'bug' | 'duvida' | 'lgpd' | 'abuso' | 'conta',
                        )
                      }
                      className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-2 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
                    >
                      <option value="duvida">Dúvida de uso</option>
                      <option value="bug">Erro / Bug técnico</option>
                      <option value="conta">Conta / Login Google / E-mail</option>
                      <option value="lgpd">Privacidade / Dados (LGPD)</option>
                      <option value="abuso">Denúncia ou bloqueio incorreto</option>
                    </select>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="sm:col-span-2 block space-y-1.5">
                    <span className="text-xs font-medium text-[#d1d5db]">Assunto</span>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Ex.: Erro ao iniciar microfone na sala"
                      className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-2 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#d1d5db]">Código do erro</span>
                    <input
                      type="text"
                      value={errorCode}
                      onChange={(e) => setErrorCode(e.target.value)}
                      placeholder="ENT-..."
                      className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-2 font-mono text-xs text-[#f3f4f6] outline-none focus:border-[#9ca3af]"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#d1d5db]">Descrição detalhada</span>
                  <textarea
                    required
                    minLength={15}
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Conte o que aconteceu, em qual navegador e página..."
                    className="w-full rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-2 text-sm text-[#f3f4f6] outline-none focus:border-[#9ca3af] resize-y"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#f3f4f6] px-4 py-2.5 text-xs font-semibold text-[#0f1012] hover:bg-white disabled:opacity-50 cursor-pointer"
                >
                  <Send size={14} />
                  {submitting ? 'Enviando...' : 'Enviar para o suporte'}
                </button>
              </form>
            )}
          </section>

          <aside className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-[#262930] bg-[#16181c] p-5 space-y-3">
              <h2 className="text-sm font-semibold">Perguntas frequentes</h2>
              <div className="space-y-3">
                {FAQ_ITEMS.map((item) => (
                  <div key={item.q} className="border-t border-[#22252b] pt-3 first:border-0 first:pt-0 space-y-1">
                    <p className="text-xs font-medium text-[#f3f4f6]">{item.q}</p>
                    <p className="text-xs leading-relaxed text-[#9ca3af]">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#262930] bg-[#16181c] p-5 space-y-2 text-xs text-[#9ca3af]">
              <p className="font-semibold text-[#f3f4f6]">Canal técnico no GitHub</p>
              <p>
                Você também pode acompanhar correções ou abrir uma issue diretamente no repositório
                do projeto.
              </p>
              <a
                href="https://github.com/LucasLibonatti/EntrevistAI/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#f3f4f6] underline"
              >
                Abrir Issues no GitHub
                <ExternalLink size={12} />
              </a>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default SupportPage;
