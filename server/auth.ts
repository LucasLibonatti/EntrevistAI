import { betterAuth } from 'better-auth';
import type { Context, Next } from 'hono';
import { getPool, query } from './db.js';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
}

export type AppEnv = {
  Variables: {
    user: AuthUser;
  };
};

let authInstance: ReturnType<typeof createAuth> | null = null;

function createAuth() {
  const baseURL =
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : 'http://localhost:5173');

  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const githubClientId = process.env.GITHUB_CLIENT_ID;
  const githubClientSecret = process.env.GITHUB_CLIENT_SECRET;

  const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
  if (googleClientId && googleClientSecret) {
    socialProviders.google = {
      clientId: googleClientId,
      clientSecret: googleClientSecret,
    };
  }
  if (githubClientId && githubClientSecret) {
    socialProviders.github = {
      clientId: githubClientId,
      clientSecret: githubClientSecret,
    };
  }

  return betterAuth({
    database: getPool(),
    baseURL,
    secret: process.env.BETTER_AUTH_SECRET || 'dev-only-secret-change-in-production-32chars',
    trustedOrigins: (request) => {
      const origins = new Set<string>([baseURL, 'http://localhost:5173', 'http://localhost:4173']);
      if (process.env.VERCEL_URL) {
        origins.add(`https://${process.env.VERCEL_URL}`);
      }
      if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
      }
      const origin = request?.headers.get('origin');
      const host = request?.headers.get('host');
      if (origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        origins.add(origin);
      }
      if (
        origin &&
        host &&
        /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) &&
        origin === `https://${host}`
      ) {
        origins.add(origin);
      }
      return [...origins];
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
      autoSignIn: true,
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
    };
  } catch {
    return null;
  }
}

export async function requireAuth(c: Context<AppEnv>, next: Next) {
  const user = await getOptionalUser(c);
  if (!user) {
    return c.json({ error: 'Sessão expirada ou não autenticada. Faça login novamente.' }, 401);
  }
  c.set('user', user);
  await next();
}
