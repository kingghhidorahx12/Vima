import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { VimaText } from '../../design/primitives';
import { VimaButton } from '../../design/components/VimaButton';

import { VimaGlyph } from '../../design/components/VimaGlyph';
import { useVimaTheme } from '../../design/themes';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { motionTimings } from '../../motion/timing';
import { DriverStatePanel } from './DriverStatePanel';
import { driverPresentation, driverGpsLabel, driverConnectionLabel } from './driverPresentation';

/** Primary operations stay fixed; route context and secondary actions can expand/scroll. */
export function DriverMapPanel(props: ComponentProps<typeof DriverStatePanel> & {
  lifecycleSecondary?: ReactNode; onAccount?: () => void; onMinimumHeight: (height: number) => void;
  restricted?: boolean; onSafety?: () => void;
}) {
  const theme = useVimaTheme(); const presentation = driverPresentation(props.state);
  const assignment = props.state?.assignment;
  const [headingHeight, setHeadingHeight] = useState(0);
  const [actionHeight, setActionHeight] = useState(0);
  const [expandedKey, setExpandedKey] = useState<string>();
  const phaseKey = assignment && assignment.requestId + '/' + assignment.state;
  const expanded = !!phaseKey && expandedKey === phaseKey;
  const { onMinimumHeight } = props;
  const underway = assignment?.state === 'IN_PROGRESS';
  const connection = driverConnectionLabel(props.connection).label;
  const operational = presentation.variant === 'operational' && !!assignment;
  useEffect(() => {
    if (operational && headingHeight && actionHeight) onMinimumHeight(headingHeight + actionHeight + (expanded ? 218 : 64));
  }, [operational, expanded, headingHeight, actionHeight, onMinimumHeight]);
  if (!operational) return <View testID="driver-compact-content" style={{flex:1}}>
    <DriverStatePanel {...props} measureCompact={onMinimumHeight} />
  </View>;
  return <ElementEntrance key={phaseKey} testID="driver-operational-panel" timing={motionTimings.state} style={[styles.panel, { backgroundColor: theme.roles.passengerPanel }]}>
    <View testID="driver-operational-summary" onLayout={event => setHeadingHeight(event.nativeEvent.layout.height)} style={[styles.summary, { backgroundColor: '#07483F', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {props.onSafety ? <Pressable accessibilityRole="button" accessibilityLabel="Seguridad del viaje" onPress={props.onSafety}
          style={{width:44,minHeight:44,alignItems:'center',justifyContent:'center'}}>
          <VimaGlyph name="shield" color="#ABFFDB" size={24} />
        </Pressable> : <View style={{width:44,alignItems:"center"}}><VimaGlyph name={assignment.state === 'PAYMENT_PENDING' ? 'payment' : assignment.state === 'IN_PROGRESS' ? 'route' : 'recenter'} color="#ABFFDB" size={24} /></View>}
        <VimaText variant="h3" numberOfLines={2} style={{flex: 1,textAlign:"center",color:"#FFFFFF"}}>{presentation.title}</VimaText>
        <Pressable accessibilityRole="button" accessibilityLabel="Opciones del viaje" accessibilityState={{expanded}}
          onPress={() => setExpandedKey(expanded ? undefined : phaseKey)}
          style={({pressed}) => ({ width:44, minHeight: 44, alignItems:'center', justifyContent: 'center', borderRadius: 16,
            backgroundColor: pressed ? theme.roles.pressedSurface : theme.roles.elevatedSurface })}>
          <VimaText variant="bodyMedium" style={{color: theme.roles.positiveStrong}}>{expanded ? '−' : '•••'}</VimaText>
        </Pressable>
      </View>
      {['ASSIGNED', 'ARRIVED_PICKUP'].includes(assignment.state) ? <View style={[styles.pickup, { backgroundColor: "#FFFFFF15" }]}>
        <VimaGlyph name="recenter" size={20} color="#BAF3F9" />
        <VimaText variant="bodySmall" numberOfLines={2} style={{ flex: 1, color: "#FFFFFF" }}>
          {assignment.pickup.address || assignment.pickup.name}
        </VimaText>
      </View> : null}
      {assignment.preview && assignment.state !== 'PAYMENT_PENDING' && <VimaText variant="bodySmall" style={{textAlign:"center",color:"#D1FFEE",paddingVertical:4}} numberOfLines={2}>Destino · {assignment.preview.destinationName}</VimaText>}
    </View>
    <ScrollView testID="driver-operational-secondary" accessibilityElementsHidden={!expanded} importantForAccessibility={expanded ? "auto" : "no-hide-descendants"} style={[styles.secondary,!expanded && {display:"none"}]} contentContainerStyle={styles.secondaryContent} keyboardShouldPersistTaps="handled">
      <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>{presentation.copy}</VimaText>
      <VimaText variant="caption">{connection}</VimaText>
      {props.lifecycleSecondary}
      {!props.restricted && presentation.actionLabel && ['ASSIGNED', 'ARRIVED_PICKUP'].includes(assignment.state) ? <VimaButton secondary danger
        label={presentation.actionLabel} disabled={props.busy || props.retryAvailable || !props.configured}
        onPress={() => props.onCancelAssignment(assignment.requestId)} /> : null}
    </ScrollView>
    <View testID="driver-critical-region" onLayout={event => setActionHeight(event.nativeEvent.layout.height)} style={styles.actions}>
      {((!expanded && (props.connection !== 'online' || assignment.state === 'ARRIVED_PICKUP')) || !!props.error) && <View accessible={!!props.error} accessibilityRole={props.error ? 'alert' : undefined} style={{ minHeight: underway ? 34 : 18, justifyContent: 'center' }}>
        <VimaText variant="caption" accessibilityLiveRegion="polite"
          style={{textAlign:'center',color:props.error ? theme.roles.danger : theme.roles.textSecondary}}>
          {props.error || (underway || assignment.state === 'ASSIGNED' || assignment.state === 'PAYMENT_PENDING'
            ? connection : driverGpsLabel(props.state, props.error).label + ' · ' + connection)}
        </VimaText>
      </View>}
      {props.lifecycleControls}
      {props.retryAvailable ? <VimaButton secondary label="Reintentar acción" disabled={props.busy} onPress={props.onRetry} /> : null}
    </View>
  </ElementEntrance>;
}
const styles = StyleSheet.create({
  pickup: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 12 },
  panel: { flex: 1, minHeight: 0, paddingHorizontal: 16, paddingVertical: 8, gap: 8, borderRadius:24 },
  summary: { flexShrink: 0, gap: 4 },
  secondary: { flex: 1, minHeight: 0 }, secondaryContent: { gap: 8, paddingVertical: 4 },
  actions: { flexShrink: 0, gap: 8 },
});
