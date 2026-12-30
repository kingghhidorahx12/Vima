import { summarizeTrips } from './operations.ts';
import { createHash } from 'node:crypto';
import { lstat, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProductAuth } from './productAuth.ts';
import { validateSnapshot } from './matching/coordinator.ts';
import { parseCatalog, pointCatalog } from './pointCatalog.ts';

const files = ['auth-v1.json', 'matching-v1.json', 'public-points.v1.json'] as const;
const digest = (data: string) => createHash('sha256').update(data).digest('hex');

// Use a cold copy. Never start timers, a matching writer, an HTTP server or an OTP request.
export async function rehearseRecovery(source: string, secret: string) {
  const paths = files.map(name => join(source, name));
  async function revisions() {
    return Promise.all(paths.map(async path => {
      const s = await lstat(path, {bigint:true});
      if (!s.isFile()) throw Error('invalid_checkpoint_file');
      return [s.ino,s.mtimeNs,s.size].join(':');
    }));
  }
  const before = await revisions();
  const contents = await Promise.all(paths.map(path=>readFile(path,'utf8')));
  if ((await revisions()).some((v,i)=>v!==before[i])) throw Error('checkpoint_changed');
  const [auth, matching, catalog] = contents.map(text=>JSON.parse(text));
  if (auth?.version !== 2 || !auth.users?.length || matching?.version !== 4) throw Error('unsupported_checkpoint');
  const copy = await mkdtemp(join(tmpdir(),'vima-restore-'));
  try {
    for (const [index,name] of files.entries()) {
      const path = join(copy,name);
      const content = contents[index]!;
      await writeFile(path,content,{flag:'wx',mode:0o600,flush:true});
      if (digest(await readFile(path,'utf8'))!==digest(content)) throw Error('copy_mismatch');
    }
    const authority = createProductAuth({runtimeDir:copy,secret,provider:{
      start:async()=>{throw Error('no_network');},verify:async()=>false,
    }});
    await authority.ready;
    const snapshot = validateSnapshot(JSON.parse(await readFile(join(copy,files[1]),'utf8')),authority.authConfig);
    const {points,retired,proposals} = parseCatalog(catalog);
    const ids = [...retired,...points.map(p=>p.id),...proposals.map(p=>p.point.id)];
    if (new Set(ids).size!==ids.length || proposals.some(p=>!authority.authConfig.hasIdentity?.(p.author,'passenger')))
      throw Error('inconsistent_catalog');
    const visible = await pointCatalog(copy).list('');
    if (visible.points.length!==points.length || visible.review) throw Error('invalid_catalog_visibility');
    const trips = Object.values(snapshot.requests);
    return {accounts:auth.users.length as number, driverProfiles:authority.authConfig.drivers.length,
      points:points.length, proposals:proposals.length, ...summarizeTrips(trips)};
  } finally { await rm(copy,{recursive:true,force:true}); }
}
