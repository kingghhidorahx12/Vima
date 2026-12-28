import { Image, StyleSheet, Text } from 'react-native';
import { visualTokens as t } from '../tokens';
import { glyphCodepoints, glyphFamily } from '../glyphs';
import { useVimaTheme } from '../themes';

const mobility = {
  home: require('../../../assets/vima-mobility/home.png'),
  work: require('../../../assets/vima-mobility/work.png'),
  star: require('../../../assets/vima-mobility/star.png'),
  layers: require('../../../assets/vima-mobility/layers.png'),
  recenter: require('../../../assets/vima-mobility/recenter.png'),
  sun: require('../../../assets/vima-mobility/sun.png'),
  moon: require('../../../assets/vima-mobility/moon.png'),
  profile: require('../../../assets/vima-mobility/profile.png'),
  car: require('../../../assets/vima-mobility/car.png'),
  route: require('../../../assets/vima-mobility/route.png'),
  clock: require('../../../assets/vima-mobility/clock.png'),
  payment: require('../../../assets/vima-mobility/payment.png'),
  place: require('../../../assets/vima-mobility/place.png'),
  favorite: require('../../../assets/vima-mobility/favorite.png'),
};
export type VimaGlyphName = keyof typeof glyphCodepoints;
/** Decorative glyph; its containing control owns the accessible label and hit target. */
export function VimaGlyph({ name, color, size = t.components.iconSizesPx[2] }: {
  name: VimaGlyphName; color?: string; size?: number;
}) {
  const theme = useVimaTheme();
  if (Object.hasOwn(mobility, name)) return <Image accessible={false} source={mobility[name as keyof typeof mobility]}
    style={{ width: size, height: size, tintColor: color ?? theme.roles.control }} />;
  return <Text accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    allowFontScaling={false} style={[styles.icon, { color: color ?? theme.roles.control, fontSize: size, lineHeight: size, width: size, height: size }]}>
    {String.fromCodePoint(glyphCodepoints[name])}</Text>;
}
const size = t.components.iconSizesPx[2];
const styles = StyleSheet.create({
  icon: { fontFamily: glyphFamily, fontSize: size, lineHeight: size, width: size, height: size,
    includeFontPadding: false, textAlign: 'center' },
});
