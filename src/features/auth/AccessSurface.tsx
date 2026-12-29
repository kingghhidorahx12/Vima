import { JourneyHorizon, useHorizonHeight } from '../../motion/JourneyHorizon';
import { useEffect, type PropsWithChildren } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { PassengerBottomNavigation } from '../passenger/PassengerBottomNavigation';
import { VimaText } from '../../design/primitives';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaThemeToggle } from '../../design/components/VimaThemeToggle';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaNotice } from '../../design/components/VimaNotice';
import { useVimaTheme } from '../../design/themes';
import { passengerSurfaces } from '../../design/presentation';
import { visualTokens as t } from '../../design/tokens';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { fadeTo } from '../../motion/helpers';
import { motionTimings } from '../../motion/timing';
import { usePressFeedback } from '../../motion/usePressFeedback';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat } from 'react-native-reanimated';

export function AccessFrame({ children, onBack, title, passengerTab, passenger = false }: PropsWithChildren<{
  onBack?: () => void; title?: string; passengerTab?: 'Viajes' | 'Pagos' | 'Perfil'; passenger?: boolean;
}>) {
  const theme = useVimaTheme(); const press = usePressFeedback();
  const passengerSurface = passenger || !!passengerTab;
  const back = onBack ? <Animated.View style={press.style}><Pressable accessibilityRole="button" accessibilityLabel="Volver"
    onPress={onBack} onPressIn={press.onPressIn} onPressOut={press.onPressOut}
    style={[styles.back, passengerSurface && [passengerSurfaces.control, { backgroundColor: theme.roles.elevatedSurface }]]}>
    <VimaGlyph name="back" color={theme.roles.control} /></Pressable></Animated.View> : <View style={styles.back} />;
  return <SafeAreaView testID="product-access-frame" edges={passengerTab ? ['top', 'left', 'right'] : undefined}
    style={[styles.fill, { backgroundColor: passengerSurface ? theme.roles.passengerCanvas : theme.roles.background }]}>
    <ElementEntrance style={styles.fill} enter={!!passengerTab} timing={motionTimings.focus} distance={5}>
    {passengerSurface ? <View testID="passenger-section-header" style={styles.passengerHeader}>
      <View style={styles.headerSide}>{back}</View>
      <VimaText variant="h3" accessibilityRole="header" style={styles.passengerTitle}>{title}</VimaText>
      <VimaThemeToggle touchSize={44} segmented />
    </View> : null}
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.scroll, passengerSurface && styles.passengerScroll]}>
        {!passengerSurface ? <><View style={styles.top}>
          {back}
          <VimaThemeToggle touchSize={44} />
        </View>
        {title ? <VimaText variant="h2">{title}</VimaText> : <View style={styles.brand}>
          <Image source={require('../../../assets/brand/vima_header_lockup_final.png')} resizeMode="contain" style={styles.logo} accessibilityLabel="Vima" />
        </View>}</> : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
    </ElementEntrance>
    {passengerTab ? <AccountNavigation selected={passengerTab} /> : null}
  </SafeAreaView>;
}

function AccountNavigation({ selected }: { selected: 'Viajes' | 'Pagos' | 'Perfil' }) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const open = (label: typeof selected, route: Href) => { if (selected !== label) router.replace(route); };
  return <PassengerBottomNavigation visible bottomInset={bottom} selected={selected}
    onHome={() => router.dismissTo('/passenger' as Href)}
    onTrips={() => open('Viajes', '/trips' as Href)}
    onPayments={() => open('Pagos', '/payments' as Href)}
    onProfile={() => open('Perfil', '/account' as Href)} />;
}

export function AccessCard({ children, grouped = false }: PropsWithChildren<{ grouped?: boolean }>) {
  const { roles } = useVimaTheme();
  return <View style={[styles.card, grouped && styles.grouped, { backgroundColor: roles.passengerPanel,
    borderColor: roles.border }]}>{children}</View>;
}
export function AccessNotice({ children }: PropsWithChildren) {
  return <VimaNotice tone="danger">{children}</VimaNotice>;
}
export function AccessAction({ children, label, onPress, disabled = false, style }: PropsWithChildren<{
  label: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>;
}>) {
  const feedback = usePressFeedback();
  return <Animated.View style={feedback.style}><Pressable accessibilityRole="button" accessibilityLabel={label}
    disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
    onPressIn={disabled ? undefined : feedback.onPressIn} onPressOut={disabled ? undefined : feedback.onPressOut}
    style={[styles.action, style]}>{children}</Pressable></Animated.View>;
}
/** Stable across account, role and trip checks. No animation delays navigation. */
export function RestorationSurface({ stage = 'account', error = '', onRetry, onBack, closing = false }: {
  stage?: 'account' | 'identity' | 'trip' | 'driver' | 'passenger' | 'profile'; error?: string; onRetry?: () => void; onBack?: () => void;
  closing?: boolean;
}) {
  const theme = useVimaTheme();
  const horizon = useHorizonHeight();
  const { reducedMotion } = useMotionPolicy();
  const progress = useSharedValue(0);
  const moving = !reducedMotion && !error;
  useEffect(() => {
    progress.set(0);
    if (moving) progress.set(withRepeat(fadeTo(1, { ...motionTimings.state, duration: 920 }), -1, true));
    return () => cancelAnimation(progress);
  }, [moving, progress]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: (progress.get() - 0.5) * 88 }] }));
  const message = closing ? 'Cerrando tu sesión' : {
    account: 'Verificando tu cuenta', identity: 'Preparando tu viaje', trip: 'Recuperando tu viaje',
    driver: 'Preparando el modo conductor', passenger: 'Cambiando a pasajero', profile: 'Abriendo tu perfil',
  }[stage];
  return <SafeAreaView style={[styles.fill, { backgroundColor: theme.roles.background }]}>
    {!error && !closing && <JourneyHorizon height={horizon} />}
    <ScrollView contentContainerStyle={[styles.scroll, styles.restoring, !error && !closing && { paddingBottom: horizon * 0.65 }]}>
      {onBack ? <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack}
        style={[styles.back, styles.restoreBack]}><VimaGlyph name="back" color={theme.roles.control} /></Pressable> : null}
      <Image source={theme.name === 'dark' ? require('../../../assets/brand/vima_app_icon_final_1024.png')
        : require('../../../assets/brand/vima_header_lockup_final.png')} resizeMode="contain"
        style={theme.name === 'dark' ? styles.darkLogo : styles.launchLogo} accessibilityLabel="Vima" />
      {error ? <>
        <AccessNotice>{error}</AccessNotice>
        {onRetry ? <VimaButton label="Reintentar" onPress={onRetry} /> : null}
      </> : <View style={styles.progress} accessibilityLiveRegion="polite" accessibilityState={{ busy: true }}>
        {moving ? <View style={[styles.track, { backgroundColor: theme.roles.positiveWash }]}>
          <Animated.View style={[styles.sweep, { backgroundColor: theme.roles.positiveStrong }, sweep]} />
        </View> : <ActivityIndicator color={theme.roles.positiveStrong} />}
        <VimaText variant="bodySmall" style={[styles.restorationText, { color: theme.roles.textSecondary }]}>{message}</VimaText>
      </View>}
    </ScrollView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  action: { minHeight: 44 },
  fill: { flex: 1 }, scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24, gap: 20,
    maxWidth: 480, width: '100%', alignSelf: 'center' }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  passengerHeader: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 16,
    paddingTop: 8, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 4 },
  passengerTitle: { flex: 1, textAlign: 'center' },
  headerSide: { width: 78, alignItems: 'flex-start' },
  passengerScroll: { paddingHorizontal: 16, paddingTop: 4, gap: 16 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  brand: { alignSelf: 'center', padding: 8, borderRadius: t.radii.cardPx },
  logo: { width: 140, height: 44 }, card: { ...passengerSurfaces.panel, padding: 16, borderWidth: StyleSheet.hairlineWidth, gap: 12 },
  grouped: { padding: 0, gap: 0 },
  restoring: { justifyContent: 'center', gap: 18 },
  restoreBack: { position: 'absolute', top: 8, left: 16 },
  launchLogo: { alignSelf: 'center', width: 174, height: 56 },
  darkLogo: { alignSelf: 'center', width: 64, height: 64, borderRadius: 16 },
  progress: { alignItems: 'center', gap: 16 },
  track: { width: 132, height: 4, borderRadius: 2, alignItems: 'center', overflow: 'hidden' },
  sweep: { width: 44, height: 4, borderRadius: 2 },
  restorationText: { textAlign: 'center' },

});
