import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { visualTokens as t } from '../../design/tokens';
import type { DriverState } from '../../services/matching/contracts';
import type { LifecycleCommand, PostPinCommand } from '../../services/matching/lifecycle';

export function DriverLifecycleControls({ assignment, busy, queued, pendingCommands = [], onCommand, onSync, section = 'all' }: {
  assignment: NonNullable<DriverState['assignment']>; busy: boolean; queued: number;
  pendingCommands?: readonly PostPinCommand[];
  onCommand: (command: LifecycleCommand) => void; onSync: () => void;
  section?: 'all' | 'primary' | 'secondary';
}) {
  const theme = useVimaTheme(); const [pin, setPin] = useState(''); const [pinFocused, setPinFocused] = useState(false);
  const { state, lifecycle: life } = assignment;
  const [confirmFinish, setConfirmFinish] = useState(false);
  const pendingStops = pendingCommands.filter(c => c.name === 'complete_stop' && c.stopIndex >= life.completedStops);
  const nextStop = life.completedStops + pendingStops.length;
  const finishing = pendingCommands.some(c => c.name === 'finish');
  const primary = section !== 'secondary'; const secondary = section !== 'primary';
  return <View testID="driver-lifecycle-controls" style={{ gap: t.spacing.scalePx[1] }}>
    {primary && state === 'ASSIGNED' ? <VimaButton label="Llegué" disabled={busy} onPress={() => onCommand({ name: 'arrive' })} /> : null}
    {state === 'ARRIVED_PICKUP' ? <>
      {primary ? <TextInput accessibilityLabel="PIN del pasajero" value={pin} editable={!busy} onChangeText={value => setPin(value.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4}
        placeholder="– – – –" placeholderTextColor={theme.roles.textSecondary}
        onFocus={() => setPinFocused(true)} onBlur={() => setPinFocused(false)} autoCorrect={false} autoComplete="off"
        style={{ textAlign: 'center', fontSize: 26, fontWeight:'700', letterSpacing: 8, color: theme.roles.textPrimary, backgroundColor: theme.roles.subtleSurface, minHeight: 52,
          borderWidth: t.borders.standardWidthPx, borderColor: pinFocused ? theme.roles.locationStrong : theme.roles.border,
          borderRadius: t.radii.fieldPx, paddingHorizontal: t.spacing.mobileHorizontalMarginPx }} /> : null}
      {primary ? <VimaButton label="Iniciar viaje" disabled={busy || pin.length !== 4} onPress={() => onCommand({ name: 'start', pin })} /> : null}
      {secondary ? <VimaButton secondary label="Pasajero no se presentó" disabled={busy} onPress={() => onCommand({ name: 'no_show' })} /> : null}
      {secondary ? <VimaText variant="caption">Disponible a los 5 minutos de confirmar la llegada.</VimaText> : null}
    </> : null}
    {state === 'IN_PROGRESS' ? <>
      {primary ? <VimaText variant="bodySmall" style={{textAlign:'center', fontVariant:['tabular-nums']}}>
        {finishing ? 'Confirmando el cierre…' : 'Recorrido · ' + ((life.meter?.distanceMeters ?? 0)/1000).toFixed(2) + ' km' + (queued ? ' · Sincronizando…' : '')}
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
        <VimaText variant="bodySmall">El cierre anticipado calcula el importe según el recorrido y la tarifa mínima.</VimaText>
        <VimaButton label="Sí, llegué al destino" disabled={busy || finishing || nextStop !== assignment.stops.length}
          onPress={() => onCommand({ name: 'finish', kind: 'normal', finalTelemetrySequence: life.meter?.lastSequence ?? 0 })} />
        <VimaButton secondary label="Finalizar anticipadamente" disabled={busy || finishing}
          onPress={() => onCommand({ name: 'finish', kind: 'early', finalTelemetrySequence: life.meter?.lastSequence ?? 0 })} />
        <VimaButton secondary label="Continuar viaje" disabled={busy || finishing} onPress={() => setConfirmFinish(false)} />
      </> : null}
    </> : null}
    {state === 'PAYMENT_PENDING' ? <>
      {primary ? <View style={{alignItems:"center", backgroundColor:theme.roles.positiveWash,borderRadius:20,padding:12,gap:4}}>
        <VimaText variant="caption">Total en efectivo · MXN</VimaText>
        <VimaText variant="h1" style={{textAlign:"center",color:theme.roles.positiveStrong}}>{life.settlement ? "$" + (life.settlement.price.totalMinor / 100).toFixed(2) : "Verificando importe"}</VimaText>
        {life.settlement && <VimaText variant="bodySmall">{(life.settlement.metrics.distanceMeters/1000).toFixed(2)} km · {Math.floor(life.settlement.metrics.durationSeconds/60)} min · {life.settlement.kind === 'early' ? 'Cierre anticipado' : 'Tarifa acordada'}</VimaText>}
      </View> : null}
      {primary ? <VimaButton label="Efectivo recibido" disabled={busy || queued > 0 || !life.settlement} onPress={() => onCommand({ name: 'cash_received' })} /> : null}
      {secondary ? <VimaButton secondary label="Problema con el pago" disabled={busy || queued > 0} onPress={() => onCommand({ name: 'cash_problem' })} /> : null}
    </> : null}
    {primary && state !== 'IN_PROGRESS' && queued > 0 ? <VimaText variant="caption">{finishing ? 'Confirmando el cierre…' : 'Sincronización pendiente…'}</VimaText> : null}
    {secondary ? <VimaButton secondary label="Sincronizar viaje" disabled={busy} onPress={onSync} /> : null}
  </View>;
}
