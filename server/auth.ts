import { betterAuth } from 'better-auth';
import type { Context, Next } from 'hono';
import { getPool, query } from './db.js';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  emailVerified: boolean;
}

export type AppEnv = {
  Variables: {
    user: AuthUser;
  };
};

let authInstance: ReturnType<typeof createAuth> | null = null;

async function dispatchVerificationEmail(to: string, name: string, url: string) {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'EntrevistAI <onboarding@resend.dev>';

  if (!resendKey) {
    console.info(`[EntrevistAI Auth] RESEND_API_KEY ausente; link de verificação gerado para ${to}.`);
    return;
  }

  const safeName = name.replace(/[<>&"]/g, '');
  const safeUrl = url.replace(/["<>]/g, '');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: 'Confirme seu e-mail no EntrevistAI',
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111827;">
          <h2 style="margin:0 0 12px;">Confirme seu e-mail</h2>
          <p style="font-size:14px;line-height:1.5;">Olá${safeName ? `, ${safeName}` : ''}. Clique no botão abaixo para confirmar seu endereço de e-mail no EntrevistAI:</p>
          <p style="margin:20px 0;">
            <a href="${safeUrl}" style="display:inline-block;background:#111827;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">Confirmar e-mail</a>
          </p>
          <p style="font-size:12px;color:#6b7280;">Se você não solicitou este cadastro, pode ignorar esta mensagem.</p>
        </div>
      `,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.warn(`[EntrevistAI Auth] Falha ao enviar e-mail via Resend (${res.status}): ${errText.slice(0, 120)}`);
  }
}

function createAuth() {
  // Em produção (Vercel), BETTER_AUTH_URL deve ser configurado explicitamente.
  // O fallback para VERCEL_* serve apenas para previews locais/development.
  const baseURL =
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : 'http://localhost:5173');

  if (!process.env.BETTER_AUTH_URL && process.env.VERCEL) {
    console.warn('[EntrevistAI Auth] BETTER_AUTH_URL não definido no Vercel; usando fallback automático. Configure a variável em Production para evitar problemas de redirect OAuth.');
  }

  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const githubClientId = process.env.GITHUB_CLIENT_ID;
  const githubClientSecret = process.env.GITHUB_CLIENT_SECRET;

  const socialProviders: {
    google?: { clientId: string; clientSecret: string; prompt?: 'select_account' };
    github?: { clientId: string; clientSecret: string };
  } = {};

  if (googleClientId && googleClientSecret) {
    socialProviders.google = {
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      prompt: 'select_account',
    };
  }
  if (githubClientId && githubClientSecret) {
    socialProviders.github = {
      clientId: githubClientId,
      clientSecret: githubClientSecret,
    };
  }

  // BETTER_AUTH_SECRET é obrigatório em produção; falha explícita se ausente.
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('BETTER_AUTH_SECRET ausente ou muito curto (mínimo 32 caracteres). Gere uma chave segura e configure no Vercel/ambiente.');
  }

  // trustedOrigins: inclui baseURL, localhost e URLs do Vercel conhecidas.
  // Em produção, o origin da requisição (mesmo domínio) é aceito automaticamente.
  const trustedOrigins = (request?: Request) => {
    const origins = new Set<string>([baseURL, 'http://localhost:5173', 'http://localhost:4173']);
    if (process.env.VERCEL_URL) {
      origins.add(`https://${process.env.VERCEL_URL}`);
    }
    if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
      origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
    }
    const origin = request?.headers.get('origin');
    const forwardedHost = request?.headers.get('x-forwarded-host');
    const host = forwardedHost || request?.headers.get('host');
    // Permite localhost HTTP (dev)
    if (origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      origins.add(origin);
    }
    // Permite o origin da própria requisição se for HTTPS e corresponder ao host (produção mesmo domínio)
    if (
      origin &&
      host &&
      /^https:\/\/[a-z0-9.-]+$/i.test(origin) &&
      origin === `https://${host.split(',')[0].trim()}`
    ) {
      origins.add(origin);
    }
    return [...origins];
  };

  return betterAuth({
    database: getPool(),
    baseURL,
    secret,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
      autoSignIn: true,
    },
    emailVerification: {
      sendOnSignUp: Boolean(process.env.RESEND_API_KEY?.trim()),
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await dispatchVerificationEmail(user.email, user.name, url);
      },
    },
    socialProviders: Object.keys(socialProviders).length > 0 ? socialProviders : undefined,
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            try {
              const nome = user.name?.trim() || user.email?.split('@')[0] || 'Candidato';
              await query(
                `insert into public.profiles (id, nome, email, avatar_url)
                 values ($1, $2, $3, $4)
                 on conflict (id) do nothing`,
                [user.id, nome, user.email ?? null, user.image ?? null],
              );
            } catch (err) {
              console.error('Failed to auto-create profile:', err);
            }
          },
        },
      },
    },
  });
}

export function getAuth() {
  if (!authInstance) authInstance = createAuth();
  return authInstance;
}

export async function getOptionalUser(c: Context): Promise<AuthUser | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const session = await getAuth().api.getSession({ headers: c.req.raw.headers });
    if (!session?.user) return null;
    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      image: session.user.image ?? null,
      emailVerified: Boolean(session.user.emailVerified),
    };
  } catch {
    return null;
  }
}

export async function requireAuth(c: Context<AppEnv>, next: Next) {
  const user = await getOptionalUser(c);
  if (!user) {
    return c.json(
      { code: 'ENT-AUTH-401', error: 'Sessão expirada ou não autenticada. Faça login novamente.' },
      401,
    );
  }
  c.set('user', user);
  await next();
}
