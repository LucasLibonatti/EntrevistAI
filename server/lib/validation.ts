import type {
  AvatarExpression,
  InterviewStage,
  PersonaId,
  SeniorityLevel,
} from '../prompts/catalog.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VALID_PERSONAS: ReadonlySet<string> = new Set<PersonaId>([
  'calmo',
  'curioso',
  'desafiador',
  'provocador',
]);

const VALID_LEVELS: ReadonlySet<string> = new Set<SeniorityLevel>([
  'estagio',
  'junior',
  'pleno',
  'senior',
  'lideranca',
]);

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isValidPersonaId(value: string): value is PersonaId {
  return VALID_PERSONAS.has(value);
}

export function isValidSeniorityLevel(value: string): value is SeniorityLevel {
  return VALID_LEVELS.has(value);
}

export interface ValidatedProfileUpdate {
  nome?: string;
  cargo_alvo?: string | null;
  curriculo_padrao?: string | null;
  avatar_url?: string | null;
}

const DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;

function isValidAvatarValue(val: string): boolean {
  if (val.startsWith('https://')) {
    return val.length <= 500;
  }
  if (val.startsWith('data:image/')) {
    return val.length <= 150_000 && DATA_IMAGE_RE.test(val);
  }
  return false;
}

export function validateProfileUpdate(
  body: unknown,
): { ok: true; data: ValidatedProfileUpdate } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Corpo da requisição inválido.' };
  }

  const raw = body as Record<string, unknown>;
  const data: ValidatedProfileUpdate = {};

  if ('nome' in raw && raw.nome !== undefined) {
    if (typeof raw.nome !== 'string') {
      return { ok: false, error: 'O campo nome deve ser um texto.' };
    }
    const trimmed = raw.nome.trim();
    if (trimmed.length < 1 || trimmed.length > 120) {
      return { ok: false, error: 'O nome deve ter entre 1 e 120 caracteres.' };
    }
    data.nome = trimmed;
  }

  if ('cargo_alvo' in raw && raw.cargo_alvo !== undefined) {
    if (raw.cargo_alvo === null) {
      data.cargo_alvo = null;
    } else if (typeof raw.cargo_alvo === 'string') {
      const trimmed = raw.cargo_alvo.trim();
      if (trimmed.length > 120) {
        return { ok: false, error: 'O cargo alvo deve ter no máximo 120 caracteres.' };
      }
      data.cargo_alvo = trimmed.length > 0 ? trimmed : null;
    } else {
      return { ok: false, error: 'O cargo alvo deve ser um texto.' };
    }
  }

  if ('curriculo_padrao' in raw && raw.curriculo_padrao !== undefined) {
    if (raw.curriculo_padrao === null) {
      data.curriculo_padrao = null;
    } else if (typeof raw.curriculo_padrao === 'string') {
      const trimmed = raw.curriculo_padrao.trim();
      if (trimmed.length > 30_000) {
        return {
          ok: false,
          error: 'O texto do currículo excede o limite de 30.000 caracteres.',
        };
      }
      data.curriculo_padrao = trimmed.length > 0 ? trimmed : null;
    } else {
      return { ok: false, error: 'O currículo deve ser enviado em texto.' };
    }
  }

  if ('avatar_url' in raw && raw.avatar_url !== undefined) {
    if (raw.avatar_url === null || raw.avatar_url === '') {
      data.avatar_url = null;
    } else if (typeof raw.avatar_url === 'string') {
      const trimmed = raw.avatar_url.trim();
      if (!isValidAvatarValue(trimmed)) {
        return {
          ok: false,
          error: 'Foto de perfil inválida. Use uma imagem PNG/JPG/WebP de até 110 KB ou link HTTPS.',
        };
      }
      data.avatar_url = trimmed;
    } else {
      return { ok: false, error: 'Formato inválido para foto de perfil.' };
    }
  }

  return { ok: true, data };
}

export interface ValidatedCreateInterviewInput {
  interviewer_id: PersonaId;
  empresa_vaga: string;
  nivel: SeniorityLevel;
  descricao_vaga: string;
  curriculo_usado: string;
  salvar_curriculo_padrao: boolean;
}

export function validateCreateInterviewInput(
  body: unknown,
): { ok: true; data: ValidatedCreateInterviewInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Dados da entrevista inválidos.' };
  }

  const raw = body as Record<string, unknown>;

  if (typeof raw.interviewer_id !== 'string' || !isValidPersonaId(raw.interviewer_id)) {
    return {
      ok: false,
      error: 'Selecione um entrevistador válido (calmo, curioso, desafiador ou provocador).',
    };
  }

  if (typeof raw.empresa_vaga !== 'string') {
    return { ok: false, error: 'Informe a empresa e o cargo desejado.' };
  }
  const empresaVaga = raw.empresa_vaga.trim();
  if (empresaVaga.length < 2 || empresaVaga.length > 160) {
    return {
      ok: false,
      error: 'Empresa e cargo devem ter entre 2 e 160 caracteres.',
    };
  }

  const nivelRaw = typeof raw.nivel === 'string' ? raw.nivel : 'junior';
  if (!isValidSeniorityLevel(nivelRaw)) {
    return { ok: false, error: 'Nível da vaga inválido.' };
  }

  if (typeof raw.descricao_vaga !== 'string') {
    return { ok: false, error: 'Cole a descrição da vaga.' };
  }
  const descricaoVaga = raw.descricao_vaga.trim();
  if (descricaoVaga.length < 20 || descricaoVaga.length > 15_000) {
    return {
      ok: false,
      error: 'A descrição da vaga deve ter entre 20 e 15.000 caracteres.',
    };
  }

  if (typeof raw.curriculo_usado !== 'string') {
    return { ok: false, error: 'Informe o texto do seu currículo.' };
  }
  const curriculoUsado = raw.curriculo_usado.trim();
  if (curriculoUsado.length < 30 || curriculoUsado.length > 30_000) {
    return {
      ok: false,
      error: 'O currículo deve ter entre 30 e 30.000 caracteres.',
    };
  }

  return {
    ok: true,
    data: {
      interviewer_id: raw.interviewer_id,
      empresa_vaga: empresaVaga,
      nivel: nivelRaw,
      descricao_vaga: descricaoVaga,
      curriculo_usado: curriculoUsado,
      salvar_curriculo_padrao: Boolean(raw.salvar_curriculo_padrao),
    },
  };
}

export interface OpeningTurnData {
  pergunta_ia: string;
  expressao_ia: AvatarExpression;
  etapa: InterviewStage;
  dica_interna: string;
}

export function buildOpeningTurn(
  personaId: PersonaId,
  candidateName: string,
  companyRole: string,
): OpeningTurnData {
  const firstName = candidateName.trim().split(/\s+/)[0] || 'candidato';

  switch (personaId) {
    case 'calmo':
      return {
        pergunta_ia: `Olá, ${firstName}! Obrigado por estar aqui hoje para conversarmos sobre a vaga de ${companyRole}. Sei que entrevistas podem dar um frio na barriga, então fique à vontade e não precisa ter pressa. Para começarmos de forma tranquila, me fala um pouco sobre você e sua trajetória até aqui?`,
        expressao_ia: 'sorriso',
        etapa: 'abertura',
        dica_interna:
          'Apresente sua trajetória em até 2 minutos conectando sua experiência atual diretamente ao que a vaga pede.',
      };
    case 'curioso':
      return {
        pergunta_ia: `Oi, ${firstName}, tudo bem? Obrigado pelo tempo para falarmos sobre ${companyRole}. Eu já li seu currículo, mas gosto de começar entendendo a lógica por trás das escolhas. Me conta um resumo da sua trajetória e o que despertou seu interesse técnico por essa posição?`,
        expressao_ia: 'pensativo',
        etapa: 'abertura',
        dica_interna:
          'Mostre raciocínio claro: conecte seus projetos reais aos desafios técnicos da vaga em vez de apenas listar cargos.',
      };
    case 'desafiador':
      return {
        pergunta_ia: `Olá, ${firstName}. Vamos direto ao ponto porque nosso tempo é curto e quero avaliar bem sua aderência para ${companyRole}. Me resume sua trajetória focando no que você realmente construiu e entregou de concreto até hoje.`,
        expressao_ia: 'serio',
        etapa: 'abertura',
        dica_interna:
          'Evite adjetivos genéricos como "proativo". Cite projetos concretos, seu papel individual e resultados mensuráveis.',
      };
    case 'provocador':
      return {
        pergunta_ia: `Oi, ${firstName}. Li seu currículo para ${companyRole}, e já aviso que não costumo me impressionar com discurso pronto de entrevista. Esquece a biografia decorada: quem é você na prática quando o projeto aperta, e por que eu deveria continuar essa conversa com você?`,
        expressao_ia: 'cetico',
        etapa: 'abertura',
        dica_interna:
          'Mantenha a calma e responda com autenticidade: um fato real da sua experiência vale mais que qualquer frase ensaiada.',
      };
  }
}
