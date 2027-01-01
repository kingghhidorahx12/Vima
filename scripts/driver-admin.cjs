/* Private operator CLI: run INSIDE the active Gateway container (Railway SSH).
 * Input JSON via stdin; credentials come only from the container environment. */
const { Buffer } = require('node:buffer');
async function main() {
  if (process.argv.length === 3 && process.argv[2] === 'vehicle-corrections') {
    const { join } = require('node:path');
    const { readdir, readFile } = require('node:fs/promises');
    const runtime = process.env.VIMA_GEO_RUNTIME_DIR;
    if (!runtime?.startsWith('/data/')) throw new Error('The Gateway volume was not found.');
    const directory = join(runtime, 'vehicle-corrections');
    const files = await readdir(directory).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return [];
    });
    const rows = [];
    for (const file of files) {
      if (/^[0-9a-f-]{36}\.json$/.test(file)) rows.push(JSON.parse(await readFile(join(directory, file), 'utf8')));
    }
    process.stdout.write(JSON.stringify(rows) + '\n');
    return;
  }
  if (process.argv.length > 3 || process.argv[2] && !['status','operations','rollback-passenger-auth','support-panel','support-review','vehicle-review'].includes(process.argv[2])) throw new Error('Unknown administration command.');
  const secret = process.env.VIMA_DRIVER_ADMIN_SECRET;
  if (!secret || secret.length < 32) throw new Error('Driver administration is not configured in this container.');
  const operations = process.argv[2] === 'operations';
  const command = process.argv[2];
  const panel = command === 'support-panel';
  const status = panel || operations || command === 'status';
  let body = status ? '{}' : ''; if (!status) for await (const chunk of process.stdin) { body += chunk; if (Buffer.byteLength(body) > 8192) throw new Error('Input too large.'); }
  JSON.parse(body);
  const port = Number(process.env.VIMA_DRIVER_ADMIN_PORT || 8790);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid administration port.');
  const path = panel || command === 'support-review' ? 'support' : command === 'vehicle-review' ? 'vehicle-correction' : operations ? 'operations' : status ? 'pilot-status' : process.argv[2] === 'rollback-passenger-auth' ? 'rollback-passenger-auth' : 'driver-authority';
  const response = await fetch(`http://127.0.0.1:${port}/${path}`, { method: status ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, body: status ? undefined : body, signal: AbortSignal.timeout(15_000) });
  const result = await response.json();
  if (!response.ok) throw new Error(`Administration rejected (${response.status}): ${result.error}`);
  if (panel) {
    const labels = { open: 'Abierto', reviewing: 'En revisión', resolved: 'Resuelto' };
    const label = status => Object.hasOwn(labels, status ?? 'open') ? labels[status ?? 'open'] : 'Estado desconocido';
    const safe = value => String(value ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ');
    console.log('Reportes de viaje y pago');
    console.table(result.reports.map(r => ({folio:r.id,viaje:r.tripId,rol:r.role,tema:r.area,estado:label(r.status),detalle:safe(r.details)})));
    console.log('Correcciones de vehículo');
    console.table(result.corrections.map(r => ({folio:r.id,cuenta:r.accountId,estado:label(r.status),detalle:safe(r.details)})));
    return;
  }
  process.stdout.write(JSON.stringify(result) + '\n');
}
main().catch(error => { process.stderr.write(error.message + '\n'); process.exitCode = 1; });
