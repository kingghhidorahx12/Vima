import { Map, TransformRequestManager, type MapProps } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { resolveMapStyle } from './style';
import { resolveBasemapStyle } from './basemap';
import { useVimaTheme } from '../design/themes';
import { mapSourceCredits } from './sourceCredits';

export type { MapRef as VimaMapRef } from '@maplibre/maplibre-react-native';

export type VimaMapProps = Omit<MapProps, 'mapStyle' | 'attribution'> & {
  readonly compactCredits?: { readonly top: number; readonly ready: boolean };
};

/** The persistent Vima renderer. Orbis style/asset URLs enter only through map configuration. */
export function VimaMap({ style, logo, compactCredits, onTouchStart, ...props }: VimaMapProps) {
  const theme = useVimaTheme();
  // Direct access is required for Expo's public environment inlining.
  const lightStyle = resolveMapStyle(process.env.EXPO_PUBLIC_MAP_STYLE_URL, __DEV__);
  const darkStyleUrl = process.env.EXPO_PUBLIC_MAP_STYLE_DARK_URL?.trim();
  const configuredStyle = theme.roles.mapVariant === 'dark' && darkStyleUrl
    ? resolveMapStyle(darkStyleUrl, __DEV__) : lightStyle;
  const mapStyle = resolveBasemapStyle(configuredStyle, theme.roles.mapVariant);
  const displayKey = process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY?.trim();
  const [credentialReady, setCredentialReady] = useState(!displayKey);
  const [creditDismissed, setCreditDismissed] = useState(false);
  useEffect(() => {
    if (!displayKey) return;
    let active = true;
    const id = TransformRequestManager.addHeader({ id: 'vima-tomtom-orbis-display', name: 'TomTom-Api-Key',
      value: displayKey, match: /^https:\/\/api\.tomtom\.com\/maps\/orbis\// });
    const languageId = TransformRequestManager.addHeader({ id: 'vima-tomtom-incidents-language', name: 'Accept-Language',
      value: 'es-ES', match: /^https:\/\/api\.tomtom\.com\/maps\/orbis\/traffic\/incidents\// });
    // Mount the native map after its first Orbis request can receive the display header.
    queueMicrotask(() => { if (active) setCredentialReady(true); });
    return () => { active = false; TransformRequestManager.removeHeader(languageId); TransformRequestManager.removeHeader(id); };
  }, [displayKey]);
  // Only replace the credit control when we know which sources the configured style uses.
  const ownCredits = !!compactCredits && typeof mapStyle !== 'string';
  const showCredit = credentialReady && ownCredits && compactCredits.ready && !creditDismissed;
  useEffect(() => {
    if (!showCredit) return;
    const timer = setTimeout(() => setCreditDismissed(true), 5000);
    return () => clearTimeout(timer);
  }, [showCredit]);
  return credentialReady ? <>
    <Map {...props} mapStyle={mapStyle} attribution={!ownCredits} logo={compactCredits ? false : logo}
      onTouchStart={showCredit ? (event) => { setCreditDismissed(true); onTouchStart?.(event); } : onTouchStart}
      style={[styles.fill, style]} />
    {showCredit ? <MapCreditNotice top={compactCredits.top} /> : null}
  </> : <View style={[styles.fill, style]} />;
}

function MapCreditNotice({ top }: { top: number }) {
  const { roles } = useVimaTheme();
  return <View testID="map-source-notice" pointerEvents="box-none"
    style={[styles.creditNotice, { top, backgroundColor: roles.surface }]}>
    {[mapSourceCredits.openStreetMap, mapSourceCredits.openMapTiles].map(({ label, url }) =>
      <Text key={url} accessibilityRole="link" style={[styles.credit, { color: roles.textSecondary }]}
        onPress={() => { void Linking.openURL(url).catch(() => {}); }}>{label}</Text>)}
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  creditNotice: { position: 'absolute', left: 16, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, maxWidth: '55%' },
  credit: { fontSize: 11 },
});
