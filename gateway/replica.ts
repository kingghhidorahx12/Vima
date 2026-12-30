import { parseCatalog } from './pointCatalog.ts';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { rootCertificates } from 'node:tls';

export async function uploadSnapshot(encoded: string, auth: string, matching: string, catalog?: string) {
  const { user, password, host } = JSON.parse(Buffer.from(encoded, 'base64').toString());
  if (host !== 'aws-0-us-east-2.pooler.supabase.com' || !/^vima_replica[.][a-z0-9]+$/.test(user) || !password)
    throw Error('invalid_replica_target');
  const { Client } = createRequire(import.meta.url)('pg');
  const ca = await readFile(new URL('./supabase-root.crt', import.meta.url), 'utf8');
  const db = new Client({ user, password, host, port: 5432, database: 'postgres',
    ssl: { rejectUnauthorized: true, ca: [...rootCertificates, ca] },
    connectionTimeoutMillis: 8000, query_timeout: 15000, statement_timeout: 12000 });
  db.on('error', () => {}); // query failures are handled by the retry loop
  try {
    await db.connect();
    if (catalog === undefined) await db.query('select vima.save_checkpoint($1::jsonb,$2::jsonb)', [auth, matching]);
    else await db.query('select vima.save_checkpoint_with_catalog($1::jsonb,$2::jsonb,$3::jsonb)', [auth, matching, catalog]);
  } finally { await db.end(); }
}

// Observe atomic replacements only. Failed or torn reads never advance the cursor.
export function mirrorReader(dir: string, send: (auth: string, matching: string, catalog?: string) => Promise<void>, includeCatalog = false) {
  const paths = ['auth-v1.json', 'matching-v1.json', ...(includeCatalog ? ['public-points.v1.json'] : [])].map(name => join(dir, name));
  const revision = async () => (await Promise.all(paths.map(async path => {
    const s = await stat(path, { bigint: true });
    return [s.ino, s.mtimeNs, s.size].join(':');
  }))).join('/');
  let saved = '';
  return async () => {
    const before = await revision();
    if (saved === before) return false;
    const [auth, matching, catalog] = await Promise.all(paths.map(path => readFile(path, 'utf8')));
    if (before !== await revision()) return false;
    if (includeCatalog) parseCatalog(JSON.parse(catalog!));
    await send(auth!, matching!, catalog);
    saved = before;
    return true;
  };
}

export function startReplica(dir: string, encoded: string, includeCatalog = false) {
  const sync = mirrorReader(dir, (a, m, c) => uploadSnapshot(encoded, a, m, c), includeCatalog);
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  const run = async () => {
    let delay = 15000;
    try {
      if (await sync()) console.log('replica_synced');
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      console.error('replica_retry', code && /^[A-Z0-9_]{2,32}$/.test(code) ? code : 'unavailable');
      delay = 60000;
    }
    if (!stopped) timer = setTimeout(run, delay).unref();
  };
  void run();
  return () => { stopped = true; clearTimeout(timer); };
}
