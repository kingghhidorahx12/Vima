import { ElementEntrance } from './ElementEntrance';
import { motionTimings } from './timing';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useVimaTheme } from '../design/themes';

export function useHorizonHeight() {
  const { width, height, fontScale } = useWindowDimensions();
  return width > height || height < 500 || fontScale > 1.6 ? 0 : Math.min(width * 0.71, height * 0.31);
}

export function JourneyHorizon({ height }: { height: number }) {
  const dark = useVimaTheme().name === 'dark';
  if (!height) return null;
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.sky,
    { backgroundColor: dark ? '#02091B' : '#E7FDF1' }]}>
    <ElementEntrance timing={motionTimings.scene} distance={8}><Image testID="journey-landscape" accessible={false} fadeDuration={0}
      source={dark ? require('../../assets/brand/road-night.jpg') : require('../../assets/brand/road-day.jpg')}
      style={{ width: '100%', height }} resizeMode="cover" /></ElementEntrance>
  </View>;
}

/** Decorative vignette cropped from the real launch artwork; never used as a map. */
export function HorizonBanner() {
  const dark = useVimaTheme().name === 'dark';
  return <ElementEntrance pointerEvents="none" style={{height:88,overflow:'hidden',borderRadius:18}}>
    <Image accessible={false} fadeDuration={0} resizeMode="cover"
      source={dark ? require('../../assets/brand/road-night.jpg') : require('../../assets/brand/road-day.jpg')}
      style={{width:'100%',height:'100%'}} />
  </ElementEntrance>;
}

const styles = StyleSheet.create({
  sky: { justifyContent: 'flex-end', overflow: 'hidden' },
});
