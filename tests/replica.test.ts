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
