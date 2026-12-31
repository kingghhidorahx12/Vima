import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { usePressFeedback } from '../../motion/usePressFeedback';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaNotice } from '../../design/components/VimaNotice';
import { VimaGlyph, type VimaGlyphName } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { elevationStyle } from '../../design/themes/light';
import { visualTokens as t } from '../../design/tokens';
import { useHorizonArt } from '../../motion/JourneyHorizon';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { motionTimings } from '../../motion/timing';
import type { DriverState } from '../../services/matching/contracts';
import { driverConnectionLabel, driverGpsLabel, driverPresentation, type DriverConnection } from './driverPresentation';

export function DriverStatePanel({ measureCompact, state, connection, configured, busy, error, retryAvailable,
  onAvailable, onOffline, onCancelAssignment, onRetry, lifecycleControls, onAccount }: {
  measureCompact?: (height:number) => void;
  state?: DriverState; connection: DriverConnection; configured: boolean; busy: boolean; error: string;
  lifecycleControls?: ReactNode; retryAvailable: boolean; onAvailable: () => void; onOffline: () => void;
  onCancelAssignment: (requestId: string) => void; onRetry: () => void; onAccount?: () => void;
}) {
  const theme = useVimaTheme();
  const artwork = useHorizonArt();
  const accountPress = usePressFeedback();
  const presentation = driverPresentation(state);
  const [contextHeight, setContextHeight] = useState(0);
  const [actionsHeight, setActionsHeight] = useState(0);
  const compact = !!measureCompact && !state?.assignment;
  useEffect(() => {
    if (compact && contextHeight && actionsHeight) measureCompact(Math.ceil(contextHeight + actionsHeight +
      2 + t.spacing.scalePx[2]! + t.spacing.scalePx[3]!));
  },[measureCompact, compact, contextHeight, actionsHeight]);
  const gps = driverGpsLabel(state, error);
  const network = driverConnectionLabel(connection);
  const assignment = state?.assignment;
  const disabled = busy || retryAvailable || !configured;
  const action = () => {
    if (presentation.action === 'availability_available') onAvailable();
    else if (presentation.action === 'availability_offline') onOffline();
    else if (presentation.action === 'assignment_cancel' && assignment) onCancelAssignment(assignment.requestId);
  };
  const context = <View testID="driver-state-context" style={[styles.context,compact && {flexShrink:0}]}>
      <View style={[styles.headingRow, { backgroundColor: presentation.tone === 'positive' ? '#07483F' : '#162F41' }]}>
        <Image accessible={false} fadeDuration={0} resizeMode="cover"
          source={artwork}
          style={{position:'absolute',left:0,width:'100%',height:'140%',bottom:0,opacity:0.15}} />
        {onAccount && state && !assignment ? <View style={[styles.account,{backgroundColor:"#FFFFFF1F",borderRadius:22}]}>
          <Image source={require('../../../assets/driver/vehicle-approved.png')} accessible={false} fadeDuration={0}
            resizeMode="contain" style={{width:24,height:36,transform:[{rotate:'25deg'}]}} />
          <View style={[styles.beacon, {backgroundColor:presentation.tone==='positive'?'#5FF0B4':'#CED9E4'}]}/>
        </View> : null}
        <View style={styles.headingCopy}>
          <VimaText variant="h3" style={{ textAlign: 'center', color:'#FFFFFF' }}>{presentation.title}</VimaText>
          <VimaText variant="bodySmall" style={{ color: '#E0F5F0', textAlign: 'center' }}>{presentation.copy}</VimaText>
        </View>
        {onAccount && state && !assignment ? <Animated.View style={accountPress.style}><Pressable accessibilityRole="button" accessibilityLabel="Mi cuenta y ajustes"
          onPress={onAccount} onPressIn={accountPress.onPressIn} onPressOut={accountPress.onPressOut}
          style={[styles.account, { borderRadius: 16, backgroundColor: '#FFFFFF1F' }]}><VimaGlyph name="profile" color="#FFFFFF" /></Pressable></Animated.View> : null}
      </View>
      <View style={styles.statusRow}>
        <DriverStatus icon="recenter" label={gps.label} tone={gps.tone} />
        <DriverStatus icon={network.tone === 'critical' ? 'warning' : 'check'} label={network.label} tone={network.tone} />
      </View>
      {!error && !assignment && state?.lastTrip?.state === 'COMPLETED' ? <VimaText variant="bodySmall" style={{textAlign:'center'}}>
        {state.lastTrip.lifecycle.paymentOutcome === 'cash_problem' ? 'Incidencia de pago registrada' : state.lastTrip.lifecycle.paymentOutcome === 'cash_received' ? 'Último viaje · Efectivo recibido' : 'Viaje completado'}
      </VimaText> : null}
      {assignment ? <View style={[styles.pickup, { backgroundColor: theme.roles.locationWash,
        ...elevationStyle('level1', theme.roles.shadow) }]}>
        <VimaGlyph name="route" color={theme.roles.positive} />
        <View style={styles.pickupCopy}>
          <VimaText variant="bodyMedium">{assignment.journey ? 'Destino' : 'Recogida'}</VimaText>
          <VimaText variant="bodySmall" numberOfLines={2} style={{ color: theme.roles.textSecondary }}>
            {assignment.journey?.destination.name ?? assignment.pickup.name} · {assignment.journey?.destination.address ?? assignment.pickup.address}
          </VimaText>
          {['ASSIGNED', 'ARRIVED_PICKUP'].includes(assignment.state) ? <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>
            {assignment.value.etaMinutes > 0 ? `Llegada estimada: ${assignment.value.etaMinutes} min` : 'Recogida cercana'}
          </VimaText> : null}
        </View>
      </View> : null}
    </View>;
  return <ElementEntrance key={presentation.availability} timing={motionTimings.state}
    testID={`driver-surface-${presentation.variant}`} style={[styles.surface, compact && {flex:1}, { backgroundColor: theme.roles.passengerPanel }]}>
    {compact ? <ScrollView style={{flex:1}} onContentSizeChange={(_,h) => setContextHeight(h)}>{context}</ScrollView> : context}
    {presentation.variant === 'operational' && assignment ? <ScrollView testID="driver-secondary-content"
      style={styles.secondary} contentContainerStyle={styles.secondaryContent}>
      <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>Vehículo asignado</VimaText>
      <VimaText variant="bodySmall">{assignment.value.vehicle.name} · {assignment.value.vehicle.color}</VimaText>
    </ScrollView> : null}
    <View testID="driver-critical-region" onLayout={compact ? event => setActionsHeight(event.nativeEvent.layout.height) : undefined} style={[styles.actionZone, { borderTopColor: theme.roles.border }]}>
      {error ? <VimaNotice tone="danger" numberOfLines={2} style={styles.error}>{error}</VimaNotice> : null}
      {lifecycleControls}
      {presentation.actionLabel && (!assignment || ['ASSIGNED', 'ARRIVED_PICKUP'].includes(assignment.state)) ? <VimaButton label={presentation.actionLabel} secondary={presentation.action !== 'availability_available' && presentation.availability !== 'AVAILABLE'}
        danger={presentation.action === 'assignment_cancel'} loading={busy} disabled={disabled} onPress={action} /> : null}
      {retryAvailable ? <VimaButton secondary label="Reintentar acción" disabled={busy} onPress={onRetry} /> : null}
    </View>
  </ElementEntrance>;
}

function DriverStatus({ icon, label, tone }: { icon: VimaGlyphName; label: string;
  tone: 'positive' | 'warning' | 'critical' | 'location' }) {
  const theme = useVimaTheme();
  const color = tone === 'positive' ? theme.roles.positiveStrong : tone === 'warning' ? theme.roles.warning
    : tone === 'critical' ? theme.roles.danger : theme.roles.location;
  const wash = tone === 'positive' ? theme.roles.positiveWash : tone === 'warning' ? theme.roles.warningWash
    : tone === 'critical' ? theme.roles.dangerWash : theme.roles.locationWash;
  return <View style={[styles.status, { backgroundColor: wash }]}>
    <VimaGlyph name={icon} color={color} size={t.components.iconSizesPx[1]} />
    <VimaText variant="caption" numberOfLines={1}>{label}</VimaText>
  </View>;
}

const styles = StyleSheet.create({
  account: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  surface: { paddingHorizontal: 14, paddingTop: 2,
    paddingBottom: t.spacing.scalePx[3], gap: t.spacing.scalePx[2] },
  context: { gap: t.spacing.scalePx[2], flexShrink: 1 },
  actionZone: { gap: t.spacing.scalePx[1], paddingTop: t.spacing.scalePx[2], borderTopWidth: t.borders.standardWidthPx,
    flexShrink: 0 },
  headingRow: { overflow:'hidden',paddingHorizontal:10,paddingVertical:16, borderRadius: 22, flexDirection: 'row', gap: 6, alignItems: 'center' },
  headingCopy: { flex: 1, alignItems: 'stretch', gap: t.spacing.scalePx[1] },
  beacon: { position:'absolute',right:0,bottom:0,width:14,height:14,borderRadius:7,borderWidth:2,borderColor:'#123C38' },
  statusRow: { justifyContent: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.scalePx[1] },
  status: { minHeight: 36, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: t.spacing.scalePx[1],
    paddingHorizontal: t.spacing.scalePx[2], borderRadius: t.radii.pillPx },
  pickup: { flexDirection: 'row', gap: t.spacing.scalePx[2], padding: t.spacing.scalePx[2], borderRadius: t.radii.cardPx },
  pickupCopy: { flex: 1, gap: t.spacing.scalePx[0] },
  error: { minHeight: 44 },
  secondary: { maxHeight: 64, flexShrink: 1 },
  secondaryContent: { paddingVertical: t.spacing.scalePx[1], gap: t.spacing.scalePx[0] },
});
