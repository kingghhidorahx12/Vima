import { SignJWT, importPKCS8 } from 'jose';
import type { RequestState } from '../src/services/matching/contracts.ts';
import { MatchingError } from './matching/auth.ts';
import { allowFields } from './validation.ts';

type Device = { token: string; lease: string; valid: () => boolean };
type Notice = { owner: string; event: RequestState | 'OFFER' | 'REMATCH'; expires: number; current: () => boolean };
export type RideNotice = (notice: Notice) => void;
type Payload = { token: string; data: { lease: string; stamp: string; body: string };
  android: { priority: 'HIGH'; ttl: string; collapse_key: string; restricted_package_name: string } };
export type Sender = (payload: Payload) => Promise<'ok' | 'gone'>;
const copy: Partial<Record<Notice['event'], string>> = {
  OFFER: 'Nueva oferta de viaje. Abre Vima para revisarla.',
  REMATCH: 'Buscamos otro conductor para tu viaje.',
  ASSIGNED: 'Tu conductor va en camino.',
  ARRIVED_PICKUP: 'Tu conductor llegó al punto de recogida.',
  IN_PROGRESS: 'Tu viaje comenzó. Puedes compartirlo desde Seguridad.',
  PAYMENT_PENDING: 'Terminó el recorrido. Consulta el importe en Vima.',
  COMPLETED: 'Viaje finalizado. Consulta el resumen en Vima.',
  CANCELLED: 'El viaje se canceló. Abre Vima para revisar los detalles.',
  NO_DRIVER_FOUND: 'No encontramos un conductor disponible.',
};

// Ephemeral by design. Never put installation tokens in snapshots, telemetry or traces.
export function rideAlerts(now: () => number, send: Sender) {
  const devices = new Map<string, Device>();
  let stamp = 0;
  const cleanup = () => {
    for (const [owner, device] of devices) if (!device.valid()) devices.delete(owner);
  };
  const notify: RideNotice = ({ owner, event, expires, current }) => {
    const device = devices.get(owner), body = copy[event];
    if (!device || !body) return;
    stamp = Math.max(stamp + 1, now());
    const issued = stamp;
    void Promise.resolve().then(async () => {
      const ttl = Math.floor((expires - now()) / 1000);
      if (ttl < 1 || devices.get(owner) !== device || !device.valid() || !current()) return;
      const result = await send({ token: device.token, data: { lease: device.lease, stamp: String(issued), body },
        android: { priority: 'HIGH', ttl: ttl + 's', collapse_key: 'vima_ride', restricted_package_name: 'com.kingghhidorahx12.vima' } });
      if (result === 'gone' && devices.get(owner) === device) devices.delete(owner);
    }).catch(() => console.warn('ride_alert_unavailable'));
  };
  return { cleanup, notify,
    register(raw: unknown, owner: string, valid: () => boolean) {
      const { token, lease, disable } = allowFields(raw, ['token','lease','disable']);
      cleanup();
      if (!valid()) throw new MatchingError(403, 'forbidden');
      if (disable === true && token === undefined && lease === undefined) {
        devices.delete(owner); return { registered: false };
      }
      if (disable !== undefined || typeof token !== 'string' || !/^[\w:-]{32,2048}$/.test(token) ||
        typeof lease !== 'string' || !/^[0-9a-f-]{36}$/.test(lease)) throw new MatchingError(400,'invalid_matching_input');
      for (const [key, d] of devices) if (d.token === token && key !== owner) devices.delete(key);
      devices.set(owner, { token, lease, valid });
      return { registered: true };
    },
  };
}

const project = 'fleet-blend-518420-g6';
const endpoint = 'https://oauth2.googleapis.com/token';
export function fcmSender(encoded: string, validateOnly = false, transport = fetch): Sender {
  const credentials = JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));
  if (credentials.project_id !== project || credentials.client_email !== 'vima-fcm-send@' + project + '.iam.gserviceaccount.com')
    throw new Error('wrong_fcm_identity');
  let cached: { token: string; until: number } | undefined;
  async function authorize() {
    if (cached && cached.until > Date.now()) return cached.token;
    const key = await importPKCS8(credentials.private_key, 'RS256');
    const assertion = await new SignJWT({scope:'https://www.googleapis.com/auth/firebase.messaging'})
      .setProtectedHeader({alg:'RS256'}).setIssuedAt().setIssuer(credentials.client_email)
      .setAudience(endpoint).setExpirationTime('10m').sign(key);
    const response = await transport(endpoint, { method: 'POST', redirect:'error', signal:AbortSignal.timeout(4000),
      body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}) });
    if (!response.ok) throw new Error('fcm_authorization_failed');
    const data = await response.json();
    if (typeof data.access_token !== 'string') throw new Error('fcm_token_missing');
    cached = {token:data.access_token, until:Date.now() + (Number(data.expires_in) - 90) * 1000};
    return cached.token;
  }
  return async message => {
    const token = await authorize();
    const response = await transport('https://fcm.googleapis.com/v1/projects/' + project + '/messages:send', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(4500),
      headers:{ Authorization:'Bearer ' + token, 'Content-Type':'application/json' },
      body:JSON.stringify({message,validate_only:validateOnly}) });
    if (response.ok) return 'ok';
    if (response.status === 401) cached = undefined;
    const error = await response.json().catch(() => null);
    if (error?.error?.details?.some((d: {errorCode?:string}) => d.errorCode === 'UNREGISTERED')) return 'gone';
    throw new Error('fcm_rejected_' + response.status);
  };
}
