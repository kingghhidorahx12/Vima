import { Map, TransformRequestManager, type MapProps } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { resolveMapStyle } from './style';
import { resolveBasemapStyle } from './basemap';
import { useVimaTheme } from '../design/themes';

export type { MapRef as VimaMapRef } from '@maplibre/maplibre-react-native';

export type VimaMapProps = Omit<MapProps, 'mapStyle' | 'attribution'> & {
  readonly compactCredits?: boolean;
};

/** The persistent Vima renderer. Orbis style/asset URLs enter only through map configuration. */
export function VimaMap({ style, logo, compactCredits, ...props }: VimaMapProps) {
  const theme = useVimaTheme();
  // Direct access is required for Expo's public environment inlining.
  const lightStyle = resolveMapStyle(process.env.EXPO_PUBLIC_MAP_STYLE_URL, __DEV__);
  const darkStyleUrl = process.env.EXPO_PUBLIC_MAP_STYLE_DARK_URL?.trim();
  const configuredStyle = theme.roles.mapVariant === 'dark' && darkStyleUrl
    ? resolveMapStyle(darkStyleUrl, __DEV__) : lightStyle;
  const mapStyle = resolveBasemapStyle(configuredStyle, theme.roles.mapVariant);
  const displayKey = process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY?.trim();
  const [credentialReady, setCredentialReady] = useState(!displayKey);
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
  const inlineCredits = compactCredits && typeof mapStyle !== 'string';
  return credentialReady ? <>
    <Map {...props} mapStyle={mapStyle} attribution={!inlineCredits} logo={compactCredits ? false : logo}
      style={[styles.fill, style]} />
    {inlineCredits ? <MapCredits /> : null}
  </> : <View style={[styles.fill, style]} />;
}

const mapCredits = [
  ['© OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
  ['OpenFreeMap', 'https://openfreemap.org'],
  ['© OpenMapTiles', 'https://openmaptiles.org'],
  ['Positron / CARTO', 'https://github.com/openmaptiles/positron-gl-style'],
] as const;

function MapCredits() {
  const { roles } = useVimaTheme();
  return <View style={styles.creditsPosition} pointerEvents="box-none">
    <Text numberOfLines={1} adjustsFontSizeToFit
      style={[styles.credits, { color: roles.textSecondary, backgroundColor: roles.surface }]}>
      {mapCredits.map(([label, url], index) => <Text key={url}>
        {index ? ' · ' : null}
        <Text accessibilityRole="link" accessibilityLabel={label}
          onPress={() => { void Linking.openURL(url).catch(() => {}); }}>{label}</Text>
      </Text>)}
    </Text>
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  creditsPosition: { position: 'absolute', bottom: 2, left: 10, right: 10, alignItems: 'center' },
  credits: { fontSize: 10, lineHeight: 14, borderRadius: 7, textAlign: 'center',
    paddingHorizontal: 5, paddingVertical: 1 },
});
