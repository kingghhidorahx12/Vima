// Local preflight only. No credentials, Gateway connection or mutation.
import { parseDriverAdmin } from '../gateway/driverAuthority.ts';

try {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    input += chunk;
    if (Buffer.byteLength(input) > 8192) throw new Error();
  }
  const command = parseDriverAdmin(JSON.parse(input));
  const actions = {
    approve: 'Aprobar conductor y vehículo',
    suspend: 'Suspender nuevas asignaciones',
    revoke: 'Revocar capacidad de conductor',
    security_block: 'Aplicar bloqueo de seguridad',
    security_unblock: 'Retirar bloqueo de seguridad',
  };
  console.log(JSON.stringify({
    previewOnly: true, operationId: command.operationId, accountSuffix: command.accountId.slice(-6),
    action: actions[command.action], plateSuffix: command.vehicle?.plate.slice(-3),
  }));
} catch {
  console.error('Decisión inválida. No se envió ninguna operación.');
  process.exitCode = 1;
}
