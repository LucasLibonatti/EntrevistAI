import { Pool, type QueryResultRow } from 'pg';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('Variável de ambiente DATABASE_URL não configurada.');
  }
  const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
  let connectionString = url;
  if (!isLocal) {
    try {
      const parsed = new URL(url);
      parsed.searchParams.delete('sslmode');
      connectionString = parsed.toString();
    } catch {
      connectionString = url.replace(
        /([?&])sslmode=[^&]*(&?)/i,
        (_, p1: string, p2: string) => (p1 === '?' && p2 ? '?' : p2 ? p1 : ''),
      );
    }
  }
  pool = new Pool({
    connectionString,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
  });
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<T[]> {
  const res = await getPool().query<T>(text, params);
  return res.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
