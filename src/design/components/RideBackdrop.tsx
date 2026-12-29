import { Image, View, StyleSheet } from 'react-native';
import { useVimaTheme } from '../themes';

export const panelGeometry = { inset: 12, rise: 34, backingHeight: 84, crownHeight: 58, overlap: 8 } as const;
const crownTop = -12;

export function RideBackdrop({bottom=0}:{bottom?:number}) {
  const theme=useVimaTheme();
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image testID="ride-panel-backing" accessible={false} fadeDuration={0}
      source={require('../../../assets/passenger/home-backing.png')} resizeMode="stretch"
      style={{position:'absolute',top:crownTop-panelGeometry.rise,left:panelGeometry.inset,right:panelGeometry.inset,width:undefined,height:panelGeometry.backingHeight,tintColor:theme.roles.homeCardBacking}}/>
    <View testID="ride-card" style={[styles.body,{bottom,backgroundColor:theme.roles.passengerPanel}]} />
    <Image testID="ride-panel-crown" accessible={false} fadeDuration={0}
      source={require('../../../assets/passenger/home-crown.png')} resizeMode="stretch"
      style={[styles.crown,{tintColor:theme.roles.passengerPanel}]} />
  </View>;
}

const styles=StyleSheet.create({
  crown: { position:'absolute',top:crownTop,left:0,width:'100%',height:panelGeometry.crownHeight },
  body: { position:'absolute',left:0,right:0,top:crownTop+panelGeometry.crownHeight-panelGeometry.overlap,borderRadius:26,borderTopLeftRadius:0,borderTopRightRadius:0,
    boxShadow: [{ offsetX: 0, offsetY: 5, blurRadius: 14, color: 'rgba(7,50,50,0.24)' }] },
});
