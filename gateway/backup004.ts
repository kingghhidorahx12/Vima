import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Before opening either writer. Never replace the original checkpoint on restart.
export function backup004(dir: string) {
  const target = join(dir, 'before-004');
  if (existsSync(target)) return;
  const tmp = target + '.' + process.pid + '.' + Date.now();
  mkdirSync(tmp, { mode: 0o700 });
  const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
  const counts: number[] = [];
  for (const file of ['auth-v1.json', 'matching-v1.json', 'place-contributions.v1.json', 'place-popularity.v1.json']) {
    if (file.startsWith('place-') && !existsSync(join(dir, file))) continue;
    const source = readFileSync(join(dir, file));
    const parsed = JSON.parse(source.toString());
    if (file === 'auth-v1.json') {
      if (!Array.isArray(parsed.users) || !parsed.users.length || !Array.isArray(parsed.sessions)) throw Error('missing_accounts');
      counts.push(parsed.users.length, parsed.sessions.length);
    } else if (file === 'matching-v1.json') {
      if (!parsed.requests) throw Error('invalid_trips');
      counts.push(Object.keys(parsed.requests).length);
    }
    const dest = join(tmp, file);
    writeFileSync(dest, source, { mode: 0o600, flag: 'wx', flush: true });
    if (digest(source) !== digest(readFileSync(dest))) throw Error('checkpoint_verification_failed');
  }
  renameSync(tmp, target);
  console.log(JSON.stringify({ event: 'checkpoint-004-verified', counts }));
}
