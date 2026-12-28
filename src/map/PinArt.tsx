import { Image } from 'react-native';
export function PinArt({ origin, small = false }: { origin: boolean; small?: boolean }) {
  return <Image accessible={false} fadeDuration={0} style={{ width: small ? 20 : 30, height: small ? 24 : 36 }}
    source={origin ? require('../../assets/vima-mobility/pickup.png') : require('../../assets/vima-mobility/arrival.png')} />;
}
