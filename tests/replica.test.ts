import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mirrorReader, uploadSnapshot } from '../gateway/replica.ts';

test('replica retries failed uploads, skips idle state and catches subsequent changes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'vima-replica-'));
  try {
    let attempts = 0;
    const sync = mirrorReader(dir, async (a, m) => {
      if (++attempts === 1) throw Error('offline');
      assert.equal(a, '{}'); assert.equal(m, attempts === 2 ? '{}' : '{"version":4}');
    });
    await assert.rejects(sync(), /ENOENT/);
    await writeFile(join(dir, 'auth-v1.json'), '{}');
    await writeFile(join(dir, 'matching-v1.json'), '{}');
    await assert.rejects(sync(), /offline/);
    assert.equal(await sync(), true);
    assert.equal(await sync(), false);
    await writeFile(join(dir, 'matching-v1.json'), '{"version":4}');
    assert.equal(await sync(), true);
    assert.equal(attempts, 3);
    await assert.rejects(uploadSnapshot('e30=', '{}', '{}'), /invalid_replica_target/);
  } finally { await rm(dir, { recursive: true }); }
});

test('catalog replication is opt-in, follows catalog-only edits, retries and never replaces missing data with an empty catalog',async()=>{
  const dir = await mkdtemp(join(tmpdir(), 'vima-catalog-replica-'));
  try {
    for (const file of ['auth-v1.json','matching-v1.json']) await writeFile(join(dir,file),'{}');
    const path=join(dir,'public-points.v1.json');
    const sent:string[]=[];
    const sync=mirrorReader(dir,async (_a,_m,c)=>{
      assert.ok(c);
      sent.push(c);
      if(sent.length===1) throw Error('transient');
    },true);
    await assert.rejects(sync(),/ENOENT/);
    await writeFile(path,'{"version":1,"points":[{}]}');
    await assert.rejects(sync(),/invalid_point/);
    await writeFile(path,'{"version":1,"points":[]}');
    await assert.rejects(sync(),/transient/);
    assert.equal(await sync(),true);
    assert.equal(await sync(),false);
    await writeFile(path,'{"version":1,"points":[],"retired":["personal-1000000000"]}');
    assert.equal(await sync(),true);
    assert.equal(sent.length,3);
    assert.equal(sent[0],sent[1]);
  } finally {await rm(dir,{recursive:true,force:true});}
});
