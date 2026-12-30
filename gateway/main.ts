import { fcmSender } from './rideAlerts.ts';
import { startReplica } from './replica.ts';
import { backup004 } from './backup004.ts';
import { gatewayConfig } from './config.ts';
import { createTomTomAdapter } from './tomtom.ts';
import { createGateway } from './server.ts';
import { localPlaces } from './places.ts';
import { loadPricingConfig } from './pricing/config.ts';
import { loadPlaceMediaCatalog } from './placeMedia.ts';
import { loadAuthConfig } from './matching/auth.ts';
import { createProductAuth, createTwilioVerifyProvider } from './productAuth.ts';
import { googleFromEnv } from './googleIdentity.ts';
import { createDriverAdminServer } from './driverAdmin.ts';

const config = gatewayConfig();
const key = process.env.TOMTOM_API_KEY;
const pricing = await loadPricingConfig(process.env.VIMA_PRICING_CONFIG_PATH);
const provider = process.env.VIMA_PRODUCT_AUTH_PROVIDER;
if (provider && provider !== 'twilio' && provider !== 'google') throw new Error('invalid_product_auth_provider');
const productAuthEnabled = !config.qa && !!provider;
const pilotAccountId = process.env.VIMA_DRIVER_PILOT_ACCOUNT_ID?.trim();
const driverAdminSecret = process.env.VIMA_DRIVER_ADMIN_SECRET;
if (productAuthEnabled && driverAdminSecret && !pilotAccountId) throw new Error('driver_pilot_account_required');
if (productAuthEnabled && config.runtimeDir?.startsWith('/data/')) backup004(config.runtimeDir);
const productAuth = productAuthEnabled
  ? createProductAuth({ runtimeDir: config.runtimeDir ?? '.runtime', secret: process.env.VIMA_PRODUCT_AUTH_SECRET ?? '',
    driverPilotAccountId: pilotAccountId,
    ...(provider === 'google' ? { google: googleFromEnv(process.env) } :
      { provider: createTwilioVerifyProvider({ accountSid: process.env.TWILIO_ACCOUNT_SID ?? '',
        serviceSid: process.env.TWILIO_VERIFY_SERVICE_SID ?? '', authToken: process.env.TWILIO_AUTH_TOKEN ?? '' }) }) })
  : undefined;

const server = createGateway(config, createTomTomAdapter(key, config), {
  alertSender: productAuth && process.env.VIMA_FCM_SENDER ? fcmSender(process.env.VIMA_FCM_SENDER) : undefined,
  pricing,
  // Enabling product auth removes the QA-token authority from production.
  auth: productAuthEnabled ? undefined : loadAuthConfig(process.env.VIMA_AUTH_CONFIG_PATH),
  productAuth, pointPublisherId: pilotAccountId,
  media: await loadPlaceMediaCatalog(process.env.VIMA_PLACE_MEDIA_DIR, localPlaces),
  configured: Boolean(key?.trim()), localPlaces,
  logger: entry => process.stdout.write(JSON.stringify(entry) + '\n'),
});
if (productAuth && config.runtimeDir?.startsWith('/data/') && process.env.VIMA_REPLICA) {
  const dir = config.runtimeDir, encoded = process.env.VIMA_REPLICA;
  void productAuth.ready.then(() => {
    server.once('close', startReplica(dir, encoded, process.env.VIMA_REPLICA_CATALOG === '1'));
  }, () => {});
}
server.listen(config.port, config.host, () => process.stdout.write(JSON.stringify({ event: 'gateway-ready',
  host: config.host, port: config.port, configured: Boolean(key?.trim()), pricingStatus: pricing.status,
  ...(pricing.status === 'ready' ? { pricingVersion: pricing.config.version } : {}) }) + '\n'));
server.on('error', () => { process.stderr.write('gateway_start_failed\n'); process.exitCode = 1; });
if (productAuthEnabled && driverAdminSecret) {
  const port = Number(process.env.VIMA_DRIVER_ADMIN_PORT ?? 8790);
  if (!Number.isInteger(port) || port < 1 || port > 65535 || port === config.port) throw new Error('invalid_driver_admin_port');
  const admin = createDriverAdminServer(driverAdminSecret, server);
  admin.listen(port, '127.0.0.1');
  admin.on('error', () => { server.close(); process.exitCode = 1; });
  server.on('close', () => admin.close());
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => server.close());
