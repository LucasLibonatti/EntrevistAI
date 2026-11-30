export type Locale = 'pt' | 'en';
export type ThemeMode = 'dark' | 'light';

const EN_MAP: Record<string, string> = {
  'Modo local': 'Local mode',
  'Preparação': 'Setup',
  'Histórico': 'History',
  'Configurações': 'Settings',
  'Suporte': 'Support',
  'Entrar na conta': 'Sign in to account',
  'Sessão local': 'Local session',
  'Sair': 'Sign out',
  'Entrar': 'Sign in',
  'Criar conta': 'Create account',
  'Baseado em 20 entrevistas reais em português': 'Modeled on 20 real job interviews',
  'Prepare sua próxima entrevista.': 'Practice your next interview.',
  'Pratique com perguntas sobre a vaga e o seu currículo. Ao terminar, veja onde suas respostas foram claras e quais merecem mais detalhes.':
    'Practice with questions tailored to the job description and your resume. Afterward, see where your answers were clear and where to add stronger evidence.',
  'Preparar entrevista': 'Set up interview',
  'Começar entrevista': 'Start interview',
  'Testar sem conta': 'Try without account',
  '4 perfis de pressão': '4 pressure profiles',
  'Voz em português': 'Neural voice',
  'Avaliação por resposta': 'Answer-by-answer review',
  'Entrevista técnica': 'Technical interview',
  'Simulação com inteligência artificial': 'AI-powered interview practice',
  'Escolha quem vai te entrevistar': 'Choose your interviewer',
  'Cada perfil conduz a entrevista com um foco e um nível de exigência próprios.':
    'Each persona conducts the interview with its own focus, pacing, and pressure level.',
  'Configure vaga e currículo': 'Set job role & resume',
  'Cole os requisitos da vaga, seu currículo e teste microfone e câmera antes de entrar.':
    'Paste the job requirements, your resume, and check your mic and camera before entering.',
  'Responda por voz ou texto': 'Answer by voice or text',
  'Converse em tempo real com legendas, cronômetro e um botão de dica caso trave.':
    'Talk in real time with live captions, a timer, and a quick tactical hint if you get stuck.',
  'Revise cada resposta': 'Review every answer',
  'Veja sua avaliação por pergunta e sugestões baseadas no seu currículo.':
    'Inspect per-question scoring and suggested improvements grounded only in your resume.',
  'Simulador de entrevistas em português': 'Interactive interview simulator',
  'Termos de Uso': 'Terms of Use',
  'Privacidade (LGPD)': 'Privacy Policy',
  'Diretrizes': 'Guidelines',
  'Entrar no EntrevistAI': 'Sign in to EntrevistAI',
  'Guarde seu currículo padrão e acompanhe suas simulações.':
    'Save your default resume and keep track of your practice sessions.',
  'Servidor sem banco configurado': 'Database offline',
  'Você pode testar o simulador agora no modo local, direto no navegador.':
    'You can test the simulator right now in local browser mode.',
  'Entrar no modo local': 'Enter local mode',
  'Continuar com Google': 'Continue with Google',
  'Continuar com GitHub': 'Continue with GitHub',
  'ou via e-mail': 'or with email',
  'Nome completo': 'Full name',
  'E-mail': 'Email',
  'Senha': 'Password',
  'Processando...': 'Processing...',
  'Escolha o estilo de entrevista, cole a vaga e confira seu áudio.':
    'Pick an interviewer style, paste the job posting, and test your audio.',
  'Preencher exemplo': 'Fill sample',
  '1. Entrevistador': '1. Interviewer',
  '2. Vaga e currículo': '2. Job & resume',
  '3. Câmera e microfone': '3. Camera & microphone',
  'Empresa e cargo': 'Company & role',
  'Nível': 'Seniority',
  'Descrição da vaga': 'Job description',
  'Seu currículo (.pdf, .txt ou texto)': 'Your resume (.pdf, .txt or text)',
  'Importar PDF / TXT / MD': 'Import PDF / TXT / MD',
  'Lendo PDF...': 'Reading PDF...',
  'Salvar como currículo padrão para próximas simulações':
    'Save as my default resume for future sessions',
  'Recarregar': 'Reload',
  'Câmera desligada': 'Camera off',
  'Nível do microfone': 'Microphone level',
  'Mudo': 'Muted',
  'Entrar na sala': 'Join interview room',
  'Preparando sala...': 'Preparing room...',
  'Suas simulações recentes.': 'Your recent practice interviews.',
  'Nova simulação': 'New interview',
  'Carregando histórico...': 'Loading history...',
  'Nenhuma simulação ainda.': 'No interviews yet.',
  'Abra o lobby, escolha um entrevistador e faça sua primeira prática.':
    'Open the setup lobby, pick an interviewer, and start your first session.',
  'Ir para o lobby': 'Go to setup',
  'Ver relatório': 'View report',
  'Continuar sala': 'Resume room',
  'Abrir sala': 'Open room',
  'Voltar para histórico': 'Back to history',
  'Imprimir / PDF': 'Print / PDF',
  'Precisão': 'Accuracy',
  'Pontos fortes': 'Strengths',
  'Onde melhorar': 'Where to improve',
  'Avaliação por pergunta': 'Question-by-question review',
  'Gerar análise': 'Generate review',
  'Carregando relatório...': 'Loading report...',
  'Analisando suas respostas...': 'Analyzing your answers...',
  'Algo deu errado': 'Something went wrong',
  'Recarregar página': 'Reload page',
  'Ir para o início': 'Go home',
};

export function translate(locale: Locale, ptText: string, enFallback?: string): string {
  if (locale === 'pt') return ptText;
  return enFallback ?? EN_MAP[ptText] ?? ptText;
}
