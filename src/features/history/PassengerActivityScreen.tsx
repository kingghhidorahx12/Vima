import { HorizonBanner } from '../../motion/JourneyHorizon';
import { JourneyLoading } from '../../motion/JourneyLoading';
import { useRef, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, Modal, StyleSheet, View } from 'react-native';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { VimaText } from '../../design/primitives';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { useVimaTheme } from '../../design/themes';
import { visualTokens as tokens } from '../../design/tokens';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { productAuthClient } from '../../services/auth/productSession';
import { ReportIssue } from '../support/ReportIssue';
import { createMatchingClient, type MatchingClient } from '../../services/matching/client';
import type { CashReceipt, TripHistoryItem, TripHistoryView } from '../../services/matching/tripHistory';
import { AccessAction, AccessCard, AccessFrame, AccessNotice } from '../auth/AccessSurface';
import { accessErrorMessage } from '../auth/accessModel';

const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const date = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
const kilometers = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });
const cashLabels = { pending: 'Por pagar', cash_received: 'Efectivo recibido', cash_problem: 'Pago con incidencia' };
const tripLabels = {
  CANCELLED: 'Cancelado', NO_DRIVER_FOUND: 'Sin conductor', PAYMENT_PENDING: 'Por pagar', COMPLETED: 'Completado',
};
const titles = { trips: 'Mis viajes', cash: 'Pagos' };

export function PassengerActivityScreen({ view }: { view: TripHistoryView }) {
  const router = useRouter();
  const [setup] = useState(() => {
    try { return { auth: productAuthClient() }; }
    catch (error) { return { error }; }
  });
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/passenger' as Href);
  };
  if (!setup.auth) return <AccessFrame title={titles[view]} passengerTab={view === 'trips' ? 'Viajes' : 'Pagos'}>
    <AccessNotice>{accessErrorMessage(setup.error)}</AccessNotice>
  </AccessFrame>;
  return <ActivitySession auth={setup.auth} view={view} onBack={goBack} />;
}

type Auth = ReturnType<typeof productAuthClient>;

function ActivitySession({ auth, view, onBack }: { auth: Auth; view: TripHistoryView; onBack: () => void }) {
  const router = useRouter();
  const session = useSyncExternalStore(auth.subscribe, auth.getSnapshot, auth.getSnapshot);
  const canRead = session.status === 'unknown' || session.status === 'authenticated';
  const identity = useQuery({
    queryKey: ['passenger-activity-account', session.generation],
    queryFn: async ({ signal }) => {
      const account = await auth.current(signal);
      if (!account) return null;
      const context = await Storage.getItem(`vima.product-context.v1.${account.accountId}`);
      return { account, context };
    },
    enabled: canRead,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const redirect = session.status === 'signed-out' || (canRead && identity.data === null)
    ? session.reason === 'expired' ? '/auth?notice=session_expired' : '/auth'
    : session.status === 'authenticated' && identity.data?.context === 'driver' ? '/driver' : undefined;
  useEffect(() => {
    if (redirect) router.replace(redirect as Href);
  }, [redirect, router]);
  const account = session.status === 'authenticated' && !redirect ? identity.data?.account : undefined;
  if (account) return <ActivityContent key={`${account.accountId}:${session.generation}:${view}`}
    auth={auth} accountId={account.accountId} generation={session.generation} view={view} onBack={onBack} />;
  return <AccessFrame title={titles[view]} passengerTab={view === 'trips' ? 'Viajes' : 'Pagos'}>
    {session.status === 'storage-blocked' ? <>
      <AccessNotice>No pudimos abrir tu sesión en este dispositivo.</AccessNotice>
      <VimaButton secondary label="Volver al acceso" onPress={() => router.replace('/auth?notice=session_storage' as Href)} />
    </> : identity.isError && canRead ? <>
      <AccessNotice>{accessErrorMessage(identity.error)}</AccessNotice>
      <VimaButton secondary label="Reintentar" onPress={() => { void identity.refetch(); }} />
    </> : <ActivityLoading label="Verificando tu cuenta…" />}
  </AccessFrame>;
}

function ActivityLoading({ label }: { label: string }) {
  return <AccessCard><JourneyLoading label={label} /></AccessCard>;
}

function ActivityContent({ auth, accountId, generation, view, onBack }: {
  auth: Auth; accountId: string; generation: number; view: TripHistoryView; onBack: () => void;
}) {
  const { roles } = useVimaTheme();
  const { reducedMotion } = useMotionPolicy();
  const [detailId, setDetailId] = useState<string>();
  const matching = useMemo(() => createMatchingClient(auth.api, { context: 'passenger' }), [auth]);
  const history = useInfiniteQuery({
    queryKey: ['passenger-activity', accountId, generation, view],
    queryFn: ({ pageParam, signal }) => {
      const session = auth.getSnapshot();
      if (session.status !== 'authenticated' || session.generation !== generation) throw new Error('auth_cancelled');
      return matching.history(view, pageParam, signal);
    },
    initialPageParam: null as string | null,
    getNextPageParam: page => page.nextCursor ?? undefined,
    gcTime: 0,
    retry: false,
  });
  const items = history.data?.pages.flatMap(page => page.items) ?? [];
  const detail = items.find(item => item.id === detailId);
  return <AccessFrame title={titles[view]} passengerTab={view === 'trips' ? 'Viajes' : 'Pagos'}>
    {view === 'cash' ? <>
      <AccessCard>
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: roles.positiveWash }]}>
            <VimaGlyph name="payment" color={roles.positiveStrong} />
          </View>
          <View style={styles.fill}>
            <VimaText variant="bodyMedium">Efectivo</VimaText>
            <VimaText variant="bodySmall" style={{ color: roles.textSecondary }}>Paga al conductor al terminar el viaje.</VimaText>
          </View>
        </View>
      </AccessCard>
      <VimaText variant="h3" style={styles.centerText}>Actividad de pagos</VimaText>
    </> : null}
    {history.isPending ? <ActivityLoading label={view === 'cash' ? 'Cargando pagos…' : 'Cargando viajes…'} /> : null}
    {!items.length && history.isSuccess ? <AccessCard>
      <HorizonBanner />
      <View style={styles.center}>
        <VimaGlyph name={view === 'cash' ? 'payment' : 'clock'} size={30} color={roles.positiveStrong} />
        <VimaText variant="h3" style={styles.centerText}>{view === 'cash' ? 'Todavía no hay pagos' : 'Todavía no hay viajes'}</VimaText>
        <VimaText variant="bodySmall" style={[styles.centerText, { color: roles.textSecondary }]}>
          {view === 'cash' ? 'Aquí verás el importe y el estado del efectivo de tus viajes.'
            : 'Aquí verás tus viajes al terminar y tus solicitudes cerradas.'}
        </VimaText>
      </View>
      <VimaButton secondary label="Volver al inicio" onPress={onBack} />
    </AccessCard> : null}
    {items.length ? <AccessCard grouped>
      {items.map((item, index) => <ActivityRow key={item.id} item={item} view={view} separated={index > 0}
        onPress={() => setDetailId(item.id)} />)}
    </AccessCard> : null}
    {history.isError ? <AccessNotice>
      {history.isFetchNextPageError ? 'No pudimos cargar más resultados. Revisa tu conexión e inténtalo de nuevo.'
        : 'No pudimos actualizar la actividad. Revisa tu conexión e inténtalo de nuevo.'}
    </AccessNotice> : null}
    {history.hasNextPage && (!history.isError || history.isFetchNextPageError) ?
      <VimaButton secondary label={history.isFetchNextPageError ? 'Reintentar' : 'Cargar más'} loading={history.isFetching}
        onPress={() => { void history.fetchNextPage(); }} />
      : history.isError ? <VimaButton secondary label="Reintentar" loading={history.isFetching}
        onPress={() => { void history.refetch(); }} /> : null}
    {detail ? <Modal animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={() => setDetailId(undefined)}>
      <ActivityDetail onRate={async (rating,signal) => {
        const session = auth.getSnapshot();
        if (session.status !== 'authenticated' || session.generation !== generation) throw new Error('auth_cancelled');
        await matching.rateTrip(detail.id,rating,signal);
        if (!signal.aborted) void history.refetch();
      }} matching={matching} item={detail} view={view} onBack={() => setDetailId(undefined)} />
    </Modal> : null}
  </AccessFrame>;
}

function ActivityRow({ item, view, onPress, separated }: {
  item: TripHistoryItem; view: TripHistoryView; onPress: () => void; separated: boolean;
}) {
  const { roles } = useVimaTheme();
  const status = view === 'cash' && item.cash ? cashLabels[item.cash.outcome] : tripLabels[item.status];
  const success = item.status === 'COMPLETED' && item.cash.outcome === 'cash_received';
  const problem = item.cash?.outcome === 'cash_problem';
  const title = `${item.destination}, ${status}, ${date.format(item.createdAt)}`;
  return <AccessAction label={item.cash ? `${title}, ${money.format(item.cash.totalMinor / 100)} pesos` : title}
    onPress={onPress} style={[styles.listItem, separated && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: roles.border }]}>
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: roles.positiveWash }]}>
        <VimaGlyph name={view === 'cash' ? 'payment' : 'route'} color={roles.positiveStrong} />
      </View>
      <View style={styles.fill}>
        <VimaText variant="caption" numberOfLines={1} style={{color:roles.textSecondary}}>Desde {item.origin}</VimaText>
        <VimaText variant="bodyMedium">{item.destination}</VimaText>
        <VimaText variant="caption" style={{ color: roles.textSecondary }}>{date.format(item.createdAt)}</VimaText>
        {item.cash && <VimaText variant="caption" style={{color:roles.textSecondary}}>{(item.cash.distanceMeters/1000).toFixed(2)} km · {Math.ceil(item.cash.durationSeconds/60)} min</VimaText>}
      </View>
      <VimaGlyph name="chevron" color={roles.controlMuted} />
    </View>
    <View style={styles.summary}>
      <View style={[styles.status, { backgroundColor: success ? roles.positiveWash : problem ? roles.dangerWash : roles.subtleSurface }]}>
        <VimaText variant="caption" style={{ color: success ? roles.positiveStrong : problem ? roles.danger : roles.textSecondary }}>{status}</VimaText>
      </View>
      {item.cash ? <VimaText variant="bodyMedium">{money.format(item.cash.totalMinor / 100)}</VimaText> : null}
    </View>
  </AccessAction>;
}

type Rate = (rating:number,signal:AbortSignal) => Promise<void>;
function RatingCard({onRate, rating}: {onRate:Rate; rating?:number}) {
  const {roles} = useVimaTheme();
  const [score, setScore] = useState(0);
  const [saved,setSaved] = useState<number>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const request = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => request.current?.abort(), []);
  const send = async () => {
    if (!score || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError(false); setBusy(true);
    try {
      await onRate(score, controller.signal);
      if (!controller.signal.aborted) setSaved(score);
    } catch { if (!controller.signal.aborted) setError(true); }
    finally { request.current = undefined; if (!controller.signal.aborted) setBusy(false); }
  };
  const final = rating ?? saved;
  return <AccessCard>
    <VimaText variant="h3" style={styles.centerText}>{final ? 'Tu valoración · ' + final + ' de 5' : '¿Cómo condujo tu conductor?'}</VimaText>
    <View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap'}}>
      {[1,2,3,4,5].map(n => <Pressable key={n} accessibilityRole="radio" accessibilityLabel={n+' de 5'}
        accessibilityState={{checked:n===(final ?? score)}} disabled={!!final || busy} onPress={() => setScore(n)}
        style={{width:44,height:48,alignItems:'center',justifyContent:'center'}}>
        <VimaGlyph name="star" size={28} color={n <= (final ?? score) ? roles.positiveStrong : roles.textSecondary}/>
      </Pressable>)}
    </View>
    {error && !final ? <AccessNotice>No se confirmó el envío. Revisa el viaje antes de reintentar.</AccessNotice> : null}
    {!final ? <VimaButton label={score ? 'Enviar valoración · ' + score + '/5' : 'Selecciona una valoración'} disabled={!score || busy} loading={busy} onPress={() => void send()} /> : null}
  </AccessCard>;
}
function ActivityDetail({ item, view, onBack, onRate, matching }: { matching: MatchingClient; onRate: Rate; item: TripHistoryItem; view: TripHistoryView; onBack: () => void }) {
  const { roles } = useVimaTheme();
  return <AccessFrame title={view === 'cash' ? 'Detalle del pago' : 'Detalle del viaje'} onBack={onBack} passenger>
    <AccessCard>
      <VimaText variant="h3">{tripLabels[item.status]}</VimaText>
      <VimaText variant="bodySmall" style={{ color: roles.textSecondary }}>{date.format(item.createdAt)}</VimaText>
      <View style={[styles.divider, { backgroundColor: roles.border }]} />
      <DetailField label="Origen" value={item.origin} />
      <DetailField label="Destino" value={item.destination} />
    </AccessCard>
    {item.cash ? <Receipt cash={item.cash} /> : null}
    <AccessCard><ReportIssue key={item.id + '/' + view} client={matching} tripId={item.id} area={view === 'cash' ? 'cash' : 'trip'} /></AccessCard>
    {view === "trips" && item.status === "COMPLETED" ? <RatingCard key={item.id} rating={item.rating} onRate={onRate} /> : null}
  </AccessFrame>;
}

function DetailField({ label, value, selectable }: { label: string; value: string; selectable?: boolean }) {
  const { roles } = useVimaTheme();
  return <View style={styles.field}>
    <VimaText variant="caption" style={{ color: roles.textSecondary }}>{label}</VimaText>
    <VimaText variant="bodyMedium" selectable={selectable}>{value}</VimaText>
  </View>;
}

function Receipt({ cash }: { cash: CashReceipt }) {
  const { roles } = useVimaTheme();
  const minutes = Math.floor(cash.durationSeconds / 60);
  const seconds = cash.durationSeconds % 60;
  return <AccessCard>
    <VimaText variant="h3" style={styles.centerText}>{cashLabels[cash.outcome]}</VimaText>
    <VimaText variant="h2" style={[styles.centerText,{color:roles.positiveStrong,fontVariant:["tabular-nums"]}]}>{money.format(cash.totalMinor / 100)} MXN</VimaText>
    <VimaText variant="bodySmall" style={[styles.centerText,{ color: roles.textSecondary }]}>Importe final en efectivo</VimaText>
    <View style={[styles.divider, { backgroundColor: roles.border }]} />
    <DetailField label="Distancia registrada" value={`${kilometers.format(cash.distanceMeters / 1000)} km`} />
    <DetailField label="Duración registrada" value={minutes ? `${minutes} min ${seconds} s` : `${seconds} s`} />
    {cash.disputeId ? <DetailField label="Referencia de la incidencia" value={cash.disputeId} selectable /> : null}
  </AccessCard>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0, gap: 4 },
  center: { alignItems: 'center', paddingVertical: 8, gap: 8 },
  centerText: { textAlign: 'center' },
  listItem: { marginHorizontal: 14, paddingVertical: 14, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: tokens.radii.fieldPx, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  status: { maxWidth: '100%', borderRadius: tokens.radii.pillPx, paddingHorizontal: 10, paddingVertical: 4 },
  divider: { height: StyleSheet.hairlineWidth },
  field: { gap: 4 },
});
