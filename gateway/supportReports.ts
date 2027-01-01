import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { durableJson } from './durableJson.ts';
import { MatchingError, type Principal } from './matching/auth.ts';
import { decodeSupportReceipt, isSupportStatus, type SupportArea, type SupportReceipt } from '../src/services/matching/support.ts';

type Report = SupportReceipt & { accountId: string; role: Principal['role']; tripId: string; area: SupportArea;
  details: string; createdAt: number; updatedAt: number };
const receipt = (r: Report | undefined) => r ? { id: r.id, status: r.status } : null;

export function createSupportReports(directory: string, now = Date.now) {
  const file = join(directory, 'support-v1.json');
  let tail: Promise<unknown> = Promise.resolve();
  const serial = <T>(task: () => Promise<T>) => {
    const work = tail.then(task);
    tail = work.catch(() => {});
    return work;
  };
  const read = async (): Promise<Report[]> => {
    const raw = await readFile(file, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return '[]';
    });
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows) || rows.length > 2000) throw new Error('invalid_support_store');
    const ids = new Set<string>();
    for (const row of rows as Report[]) {
      if (!decodeSupportReceipt(row) || ids.has(row.id) || typeof row.accountId !== 'string' ||
          typeof row.tripId !== 'string' || (row.role !== 'passenger' && row.role !== 'driver') ||
          (row.area !== 'trip' && row.area !== 'cash') || typeof row.details !== 'string' || row.details.length > 500 ||
          !Number.isSafeInteger(row.createdAt) || !Number.isSafeInteger(row.updatedAt)) throw new Error('invalid_support_store');
      ids.add(row.id);
    }
    return rows;
  };
  const write = async (rows: Report[]) => {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await durableJson(file, rows);
  };
  const find = (rows: Report[], p: Principal, tripId: string, area: SupportArea) =>
    rows.find(r => r.accountId === p.accountId && r.role === p.role && r.tripId === tripId && r.area === area);
  return {
    get: (p: Principal, tripId: string, area: SupportArea) => serial(async () => receipt(find(await read(), p, tripId, area))),
    create: (p: Principal, tripId: string, area: SupportArea, input: unknown) => serial(async () => {
      const details = typeof input === 'string' ? input.trim().replace(/\s+/g, ' ') : '';
      if (details.length < 8 || details.length > 500 || /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(details))
        throw new MatchingError(400, 'invalid_support_details');
      const rows = await read();
      const existing = find(rows, p, tripId, area);
      if (existing) {
        if (existing.details !== details) throw new MatchingError(409, 'support_report_exists');
        return receipt(existing);
      }
      if (rows.length >= 2000) throw new MatchingError(503, 'support_capacity');
      const time = now();
      const r: Report = { id: randomUUID(), status: 'open', accountId: p.accountId, role: p.role, tripId, area, details,
        createdAt: time, updatedAt: time };
      await write([...rows, r]);
      return receipt(r);
    }),
    inbox: () => serial(async () => {
      const correctionsDir = join(directory, 'vehicle-corrections');
      const files = await readdir(correctionsDir).catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return [];
      });
      const corrections = [];
      for (const name of files) {
        if (/^[a-f0-9-]{36}\.json$/.test(name)) corrections.push(JSON.parse(await readFile(join(correctionsDir, name), 'utf8')));
      }
      return { reports: (await read()).sort((a, b) => b.createdAt - a.createdAt), corrections };
    }),
    review: (input: unknown) => serial(async () => {
      const v = input as { id?: unknown; status?: unknown; expectedStatus?: unknown } | null;
      if (!v || typeof v !== 'object' || Object.keys(v).some(key => !['id', 'status', 'expectedStatus'].includes(key)) ||
          typeof v.id !== 'string' || !isSupportStatus(v.status) || !isSupportStatus(v.expectedStatus))
        throw new MatchingError(400, 'invalid_support_review');
      const rows = await read();
      const index = rows.findIndex(r => r.id === v.id);
      const old = rows[index];
      if (!old) throw new MatchingError(404, 'support_report_not_found');
      if (old.status === v.status) return receipt(old);
      if (old.status !== v.expectedStatus) throw new MatchingError(409, 'support_status_changed');
      const changed = { ...old, status: v.status, updatedAt: now() };
      rows[index] = changed;
      await write(rows);
      return receipt(changed);
    }),
  };
}
