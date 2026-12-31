import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { JourneyLoading } from '../../motion/JourneyLoading';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { visualTokens as t } from '../../design/tokens';
import type { DriverState } from '../../services/matching/contracts';
import type { LifecycleCommand, PostPinCommand } from '../../services/matching/lifecycle';

function PassengerWait({ arrivedAt, busy, onNoShow }: {arrivedAt?: number; busy: boolean; onNoShow: () => void}) {
  const [now, setNow] = useState(() => Date.now());
  const seconds = arrivedAt === undefined ? undefined : Math.max(0, Math.ceil((arrivedAt + 300000 - now)/1000));
  const waiting = seconds !== undefined && seconds > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);
  return <>
    <VimaButton secondary label="Pasajero no se presentó" disabled={busy || seconds !== 0} onPress={onNoShow} />
    {seconds !== 0 && <VimaText variant="caption" style={{textAlign:'center',fontVariant:['tabular-nums']}}>
      {seconds === undefined ? 'Verificando llegada…' : 'Disponible en ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0')}
    </VimaText>}
  </>;
}

export function DriverLifecycleControls({ assignment, busy, queued, pendingCommands = [], onCommand, onSync, section = 'all' }: {
  assignment: NonNullable<DriverState['assignment']>; busy: boolean; queued: number;
  pendingCommands?: readonly PostPinCommand[];
  onCommand: (command: LifecycleCommand) => void; onSync: () => void;
  section?: 'all' | 'primary' | 'secondary';
}) {
  const theme = useVimaTheme(); const [pin, setPin] = useState(''); const [pinFocused, setPinFocused] = useState(false);
  const { state, lifecycle: life } = assignment;
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [payment, setPayment] = useState<'cash_received' | 'cash_problem'>();
  const paymentDisabled = busy || queued > 0 || !life.settlement || life.settlement.assignmentId !== assignment.value.id;
  const pendingStops = pendingCommands.filter(c => c.name === 'complete_stop' && c.stopIndex >= life.completedStops);
  const nextStop = life.completedStops + pendingStops.length;
  const finishing = pendingCommands.some(c => c.name === 'finish');
  const collecting = pendingCommands.some(c => c.name === 'cash_received' || c.name === 'cash_problem');
  const primary = section !== 'secondary'; const secondary = section !== 'primary';
  return <View testID="driver-lifecycle-controls" style={{ gap: t.spacing.scalePx[1] }}>
    {primary && (finishing || collecting) && <>
      <JourneyLoading label={finishing ? 'Confirmando el cierre…' : 'Confirmando el registro del pago…'} />
      {!busy && <VimaButton secondary compact icon="refresh" label="Reintentar ahora" onPress={onSync} />}
    </>}
    {primary && state === 'ASSIGNED' ? <VimaButton label="Llegué" disabled={busy} onPress={() => onCommand({ name: 'arrive' })} /> : null}
    {state === 'ARRIVED_PICKUP' ? <>
      {primary ? <TextInput accessibilityLabel="PIN del pasajero" value={pin} editable={!busy} onChangeText={value => setPin(value.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4}
        placeholder="– – – –" placeholderTextColor={theme.roles.textSecondary}
        onFocus={() => setPinFocused(true)} onBlur={() => setPinFocused(false)} autoCorrect={false} autoComplete="off"
        style={{ textAlign: 'center', fontSize: 26, fontWeight:'700', letterSpacing: 8, color: theme.roles.textPrimary, backgroundColor: theme.roles.subtleSurface, minHeight: 52,
          borderWidth: t.borders.standardWidthPx, borderColor: pinFocused ? theme.roles.locationStrong : theme.roles.border,
          borderRadius: t.radii.fieldPx, paddingHorizontal: t.spacing.mobileHorizontalMarginPx }} /> : null}
      {primary ? <VimaButton label="Iniciar viaje" disabled={busy || pin.length !== 4} onPress={() => onCommand({ name: 'start', pin })} /> : null}
      {secondary && <PassengerWait arrivedAt={life.arrivedAt} busy={busy} onNoShow={() => onCommand({name:'no_show'})} />}
    </> : null}
    {state === 'IN_PROGRESS' && !finishing ? <>
      {primary ? <VimaText variant="bodySmall" style={{textAlign:'center', fontVariant:['tabular-nums']}}>
        {'Recorrido · ' + ((life.meter?.distanceMeters ?? 0)/1000).toFixed(2) + ' km'}
      </VimaText> : null}
      {secondary && pendingStops.length ? <VimaText variant="caption">{pendingStops.length} paradas pendientes de confirmar.</VimaText> : null}
      {primary && assignment.stops[nextStop] ? <VimaButton secondary label={`Completar parada: ${assignment.stops[nextStop]!.name}`}
        disabled={busy || finishing} onPress={() => onCommand({ name: 'complete_stop', stopIndex: nextStop })} /> : null}
      {secondary ? assignment.additionCodes.filter(code => !life.incurredAdditionCodes.includes(code)).map(code => <VimaButton key={code} secondary
        label={`Registrar extra: ${code}`} disabled={busy || finishing || pendingCommands.some(c => c.name === 'incur_addition' && c.code === code)} onPress={() => onCommand({ name: 'incur_addition', code })} />) : null}
      {primary && !confirmFinish ? <VimaButton label="Finalizar viaje" disabled={busy || finishing}
        onPress={() => setConfirmFinish(true)} /> : null}
      {primary && confirmFinish && !finishing ? <>
        <VimaText variant="bodyMedium" style={{textAlign:'center'}}>¿Llegaste al destino acordado?</VimaText>
        <VimaText variant="bodySmall" style={{textAlign:'center',color:theme.roles.textSecondary}}>Si terminas antes, se calcula el recorrido con la tarifa mínima, sin superar el precio acordado en viajes nuevos.</VimaText>
        <VimaButton label="Sí, llegué al destino" disabled={busy || finishing || nextStop !== assignment.stops.length}
          onPress={() => onCommand({ name: 'finish', kind: 'normal', finalTelemetrySequence: life.meter?.lastSequence ?? 0 })} />
        <VimaButton secondary label="Finalizar anticipadamente" disabled={busy || finishing}
          onPress={() => onCommand({ name: 'finish', kind: 'early', finalTelemetrySequence: life.meter?.lastSequence ?? 0 })} />
        <VimaButton secondary label="Continuar viaje" disabled={busy || finishing} onPress={() => setConfirmFinish(false)} />
      </> : null}
    </> : null}
    {state === 'PAYMENT_PENDING' && !collecting && !finishing ? <>
      {primary ? <View style={{alignItems:"center", backgroundColor:theme.roles.positiveWash,borderRadius:20,padding:12,gap:4}}>
        <VimaText variant="caption" style={{fontWeight:'600',letterSpacing:0.5}}>Total en efectivo · MXN</VimaText>
        <VimaText variant="h1" style={{textAlign:"center",color:theme.roles.positiveStrong}}>{life.settlement ? "$" + (life.settlement.price.totalMinor / 100).toFixed(2) : "Verificando importe"}</VimaText>
        {life.settlement && <VimaText variant="bodySmall" style={{textAlign:'center',color:theme.roles.textSecondary}}>{(life.settlement.metrics.distanceMeters/1000).toFixed(2)} km · {Math.floor(life.settlement.metrics.durationSeconds/60)} min · {life.settlement.kind === 'early' ? 'Cierre anticipado' : 'Tarifa acordada'}</VimaText>}
      </View> : null}
      {primary && !payment && <>
        <VimaButton label="Efectivo recibido" disabled={paymentDisabled} onPress={() => setPayment('cash_received')} />
        <VimaButton secondary compact label="Problema con el pago" disabled={paymentDisabled} onPress={() => setPayment('cash_problem')} />
      </>}
      {primary && payment && <>
        <VimaText variant="bodySmall" style={{textAlign:'center'}} accessibilityLiveRegion="polite">
          {payment === 'cash_received' ? '¿Recibiste el importe completo?' : 'El viaje cerrará con incidencia. Este importe no contará como recibido.'}
        </VimaText>
        <VimaButton disabled={paymentDisabled} danger={payment === 'cash_problem'}
          label={payment === 'cash_received' ? 'Confirmar efectivo' : 'Registrar incidencia'}
          onPress={() => { if (!paymentDisabled) onCommand({name:payment}); }} />
        <VimaButton secondary compact label="Volver al cobro" disabled={busy || queued > 0} onPress={() => setPayment(undefined)} />
      </>}
    </> : null}
    {primary && !finishing && !collecting && state !== 'IN_PROGRESS' && queued > 0 && <VimaText variant="caption">Sincronización pendiente…</VimaText>}
    {secondary ? <VimaButton secondary label="Sincronizar viaje" disabled={busy} onPress={onSync} /> : null}
  </View>;
}
