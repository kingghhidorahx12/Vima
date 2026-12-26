import { Images, Layer, Map, TransformRequestManager, type MapProps } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { resolveMapStyle } from './style';
import { resolveBasemapStyle } from './basemap';
import { useVimaTheme } from '../design/themes';

export type { MapRef as VimaMapRef } from '@maplibre/maplibre-react-native';

export type VimaMapProps = Omit<MapProps, 'mapStyle' | 'attribution'> & { homeLandmarks?: boolean };

const homeIcons = {
  'vima-park': require('../../assets/map/park.png'),
  'vima-temple': require('../../assets/map/temple.png'),
};

/** POI coordinates come exclusively from the bundled style's vector source. */
function HomeLandmarks() {
  return <>
    <Images images={homeIcons} />
    <Layer id="vima-home-parks" type="symbol" source="openmaptiles" source-layer="poi"
      beforeId="waterway_line_label" minzoom={14}
      filter={['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'class'], 'park'],
        ['has', 'name']]}
      layout={{ 'icon-image': 'vima-park', 'icon-padding': 12, 'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.68, 17, 1] }} />
    <Layer id="vima-home-temples" type="symbol" source="openmaptiles" source-layer="poi"
      beforeId="waterway_line_label" minzoom={14}
      filter={['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'class'], 'place_of_worship'],
        ['==', ['get', 'subclass'], 'christian'],
        ['match', ['slice', ['downcase', ['to-string', ['get', 'name']]], 0, 9],
          ['catedral', 'catedral ', 'parroquia', 'santuario'], true, false]]}
      layout={{ 'icon-image': 'vima-temple', 'icon-padding': 6, 'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 17, 1] }} />
  </>;
}

/** The persistent Vima renderer. Orbis style/asset URLs enter only through map configuration. */
export function VimaMap({ style, homeLandmarks, children, ...props }: VimaMapProps) {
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
  return credentialReady ? <Map {...props} mapStyle={mapStyle} attribution style={[styles.fill, style]}>
    {children}
    {homeLandmarks && typeof mapStyle !== 'string' ? <HomeLandmarks /> : null}
  </Map>
    : <View style={[styles.fill, style]} />;
}
const styles = StyleSheet.create({ fill: { flex: 1 } });
