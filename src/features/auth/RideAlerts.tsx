import { useEffect, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaText } from '../../design/primitives';
import { productAuthClient } from '../../services/auth/productSession';

type Device = { token: string; lease: string };
const native = Platform?.OS === 'android' ? requireOptionalNativeModule<{
  enabled(owner: string): boolean;
  clear(): void;
  register(owner: string, enable: boolean): Promise<Device | null>;
}>('VimaAlerts') : null;

async function register(owner: string, enable: boolean) {
  if (!native) return false;
  const auth = productAuthClient();
  const { generation, status } = auth.getSnapshot();
  if (status !== 'authenticated') return false;
  const device = await native.register(owner, enable);
  if (!device || generation !== auth.getSnapshot().generation || !native.enabled(owner)) return false;
  return auth.api.request({ path: '/v1/ride-alerts', method: 'POST', body: device,
    decode: value => !!value && typeof value === 'object' && 'registered' in value && value.registered === true });
}

// A refresh replaces the server session. Rebind after restoration, rotation and resume.
export function useRideAlerts(owner?: string) {
  useEffect(() => {
    if (!owner || !native) return;
    const auth = productAuthClient();
    const generation = auth.getSnapshot().generation;
    const sync = () => {
      const state = auth.getSnapshot();
      if (state.status !== 'authenticated' || generation !== state.generation) return;
      if (native.enabled(owner)) void register(owner, false).catch(() => {});
    };
    const stop = auth.subscribe(() => {
      if (auth.getSnapshot().status !== 'authenticated' || generation !== auth.getSnapshot().generation) {
        if (native.enabled(owner)) native.clear();
      } else sync();
    });
    const sub = AppState.addEventListener('change', state => { if (state === 'active') sync(); });
    sync();
    return () => { stop(); sub.remove(); };
  }, [owner]);
}

export function RideAlerts({ owner }: { owner: string }) {
  const [enabled, setEnabled] = useState(() => native?.enabled?.(owner) ?? false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [settings, setSettings] = useState(false);
  if (!native?.enabled) return null;
  const toggle = async () => {
    if (busy) return;
    setBusy(true); setMessage(''); setSettings(false);
    try {
      if (enabled) {
        native.clear(); setEnabled(false);
        await productAuthClient().api.request({ path: '/v1/ride-alerts', method: 'POST', body: { disable: true },
          decode: () => true }).catch(() => {});
        return;
      }
      if (Number(Platform.Version) >= 33 && await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
          !== PermissionsAndroid.RESULTS.GRANTED) {
        setMessage('Permite las notificaciones de Vima en Android.'); setSettings(true); return;
      }
      if (!await register(owner, true)) {
        setMessage('Revisa los permisos y el canal Avisos de viaje en Android.'); setSettings(true);
        native.clear(); return;
      }
      setEnabled(true);
    } catch {
      native.clear(); setEnabled(false); setMessage('No pudimos activar los avisos. Reintenta con conexión.');
    } finally { setBusy(false); }
  };
  return <View style={{ gap: 8 }}>
    <VimaText variant="bodyMedium" style={{ textAlign: 'center' }}>Avisos de viaje</VimaText>
    <VimaText variant="bodySmall" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
      {message || (enabled ? 'Activados en este teléfono' : 'Recibe cambios del viaje aunque Vima esté cerrada.')}
    </VimaText>
    <VimaButton compact secondary loading={busy} label={enabled ? 'Desactivar avisos' : 'Activar avisos'}
      onPress={() => { void toggle(); }} />
    {settings && <VimaButton compact secondary label="Abrir ajustes" onPress={() => { void Linking.openSettings(); }} />}
  </View>;
}
