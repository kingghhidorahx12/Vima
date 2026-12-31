import { useRideAlerts } from '../auth/RideAlerts';
import { SharedPoints } from '../../services/storage/sharedPoints';
import { tripSummary } from './tripShare';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';
import { productRoleApi } from '../../services/auth/productRole';
import { showTripSafety } from '../safety/tripActions';
import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { PassengerScreen } from './PassengerScreen';
import { passengerMapConfig } from './passengerMapConfig';

import { createGeospatialClient } from '../../services/geospatial/client';
import { geospatialClientConfig } from '../../services/geospatial/config';
import { createPassengerLiveGateway } from '../../services/geospatial/passengerGateway';
import { mobilePersonalPlaces } from '../../services/geospatial/mobilePersonalPlaces';
import { mobileInstallationId } from '../../services/geospatial/mobileInstallation';
import { locateCoordinates } from '../../services/location/currentPlace';
import { createMatchingClient } from '../../services/matching/client';
import type { MatchingIdentity } from '../../services/matching/contracts';
import { productAuthClient, ProductAuthClientError } from '../../services/auth/productSession';
import { ApiError } from '../../services/api/client';
import { RestorationSurface } from '../auth/AccessSurface';
import type { ApiClient } from '../../services/api/client';

interface ProductPassengerSession { api: ApiClient; identity: MatchingIdentity;
  auth: ReturnType<typeof productAuthClient>; generation: number }

/** Product account bootstrap. QA credentials remain behind LiveAccountGate. */
interface PassengerEntryOptions {
  onOpenSavedPlacesHandled?: () => void;
}

export default function ProductPassengerScreen({ onOpenSavedPlacesHandled }: PassengerEntryOptions = {}) {
  const router = useRouter();
  const [session, setSession] = useState<ProductPassengerSession>();
  const [stage, setStage] = useState<'account' | 'identity'>('account');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(true);
  const attempt = useRef<AbortController | null>(null);
  const cancelConnect = useCallback(() => {
    attempt.current?.abort();
    attempt.current = null;
  }, []);
  const connect = useCallback(async () => {
    if (attempt.current) return;
    const controller = new AbortController();
    attempt.current = controller;
    const { signal } = controller;
    setBusy(true); setError(''); setStage('account');
    try {
      const auth = productAuthClient();
      const account = await auth.current(signal);
      if (signal.aborted) return;
      if (!account) { router.replace('/auth' as Href); return; }
      const generation = auth.getSnapshot().generation;
      const role = await Storage.getItem(`vima.product-context.v1.${account.accountId}`);
      if (signal.aborted) return;
      const restored = auth.getSnapshot();
      if (restored.generation !== generation || restored.status !== 'authenticated') { router.replace('/auth' as Href); return; }
      if (role === 'driver') { router.replace('/driver' as Href); return; }
      setStage('identity');
      const matching = createMatchingClient(auth.api);
      const identity = await matching.identity(signal);
      if (signal.aborted) return;
      if (identity.accountId !== account.accountId || identity.role !== 'passenger') {
        throw new Error('La identidad del servicio no coincide con esta cuenta.');
      }
      const snapshot = auth.getSnapshot();
      if (snapshot.status !== 'authenticated' || snapshot.generation !== generation) { router.replace('/auth' as Href); return; }
      setSession({ api: auth.api, identity, auth, generation });
    } catch (cause) {
      if (signal.aborted) return;
      if ((cause instanceof ProductAuthClientError || cause instanceof ApiError) && cause.status === 401) {
        router.replace('/auth' as Href); return;
      }
      const code = cause instanceof ProductAuthClientError ? cause.code : '';
      setError(cause instanceof Error && cause.message === 'VIMA_API_BASE_URL_REQUIRED'
        ? 'El servicio de Vima aún no está configurado.'
        : code === 'timeout' ? 'El servicio tardó demasiado. Puedes reintentar sin cerrar tu sesión.'
        : code === 'network_recoverable' ? 'No hay conexión con el servicio. Revisa internet e inténtalo de nuevo.'
        : 'No se pudo validar tu sesión. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      if (attempt.current === controller) {
        attempt.current = null;
        if (!signal.aborted) setBusy(false);
      }
    }
  }, [router]);
  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => { if (mounted) return connect(); });
    return () => { mounted = false; cancelConnect(); };
  }, [cancelConnect, connect]);
  if (session) return <ProductSessionBoundary session={session} onOpenSavedPlacesHandled={onOpenSavedPlacesHandled} />;
  return <RestorationSurface stage={stage} error={error}
    onRetry={!busy ? () => { void connect(); } : undefined} onBack={() => { cancelConnect(); router.replace('/auth' as Href); }} />;
}

/** Invalidating auth removes the protected subtree before navigation effects run. */
function ProductSessionBoundary({ session, onOpenSavedPlacesHandled }: PassengerEntryOptions & { session: ProductPassengerSession }) {
  const state = useSyncExternalStore(session.auth.subscribe, session.auth.getSnapshot, session.auth.getSnapshot);
  const router = useRouter();
  const [cache] = useState(() => new QueryClient({ defaultOptions: { mutations: { retry: false } } }));
  const valid = state.status === 'authenticated' && state.generation === session.generation;
  useEffect(() => {
    if (valid) return;
    void cache.cancelQueries(); cache.clear();
    // Account's explicit logout owns its completion/error UX; expiration must work while mounted too.
    if (state.status === 'closing' || state.reason === 'logout') return;
    router.dismissAll();
    router.replace((state.reason === 'expired' ? '/auth?notice=session_expired'
      : state.reason === 'storage' ? '/auth?notice=session_storage' : '/auth') as Href);
  }, [valid, state.status, state.reason, router, cache]);
  useEffect(() => () => { void cache.cancelQueries(); cache.clear(); }, [cache]);
  return valid ? <QueryClientProvider client={cache}><SharedPoints api={session.api}><AuthenticatedPassenger session={session} onOpenSavedPlacesHandled={onOpenSavedPlacesHandled} /></SharedPoints></QueryClientProvider>
    : <RestorationSurface closing={state.reason === 'logout'} />;
}

function AuthenticatedPassenger({ session, onOpenSavedPlacesHandled }: PassengerEntryOptions & { session: ProductPassengerSession }) {
  useRideAlerts(session.identity.accountId);
  const router = useRouter();
  const [scope] = useState(() => productRoleApi(session.api, () => session.auth.getSnapshot().generation === session.generation &&
    session.auth.getSnapshot().status === 'authenticated', 'passenger'));
  useEffect(() => () => scope.close(), [scope]);
  const [gateway] = useState(() => {
    const client = createGeospatialClient(scope.api, geospatialClientConfig.timeoutMs);
    return createPassengerLiveGateway(client, locateCoordinates,
      mobilePersonalPlaces, mobileInstallationId, process.env.EXPO_PUBLIC_VIMA_API_BASE_URL,
      { matching: createMatchingClient(scope.api, { context: 'passenger' }), accountId: session.identity.accountId, available: session.identity.matchingAvailable, compareRoutes: true });
  });
  return <PassengerScreen gateway={gateway} mapConfig={passengerMapConfig} onOpenSavedPlacesHandled={onOpenSavedPlacesHandled} boundaries={{ call() {}, safety() {},
    tripSafety: trip => {
      const message = tripSummary(trip);
      if (!message) return;
      const assignmentId = trip.assignment?.id;
      showTripSafety(message, false, trip.requestState === 'IN_PROGRESS' && assignmentId
        ? {api:scope.api,requestId:trip.id,assignmentId} : undefined);
    },
    account: () => router.push('/account' as Href),
    trips: () => router.push('/trips' as Href),
    payments: () => router.push('/payments' as Href),
    renderRestoration: ({ ready, error, offline, retry }) => ready ? null : <View testID="product-trip-restoration" style={styles.restoration}>
      <RestorationSurface stage="trip" error={offline ? 'Sin conexión. Vima recuperará tu viaje cuando vuelva internet.'
        : error ? 'No pudimos recuperar tu viaje. Revisa internet y reintenta sin cerrar tu sesión.' : ''} onRetry={retry} />
    </View>,
  }} />;
}

const styles = StyleSheet.create({ restoration: { ...StyleSheet.absoluteFill, zIndex: 30 } });
