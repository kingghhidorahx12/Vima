import { View } from 'react-native';

export const pinColor = (origin:boolean) => origin ? '#111416' : '#008861';

export function PinArt({origin,small=false,invalid=false}:{origin:boolean;small?:boolean;invalid?:boolean}) {
  const color = invalid ? '#C23445' : pinColor(origin);
  const size = small ? 14 : 22;
  const rim = small ? 1.5 : 2;
  // Anchor the origin at its center and the destination at its tip.
  return <View testID="vima-pin-art" accessible={false}
    style={{width:small?20:30,height:small?24:36,alignItems:'center',justifyContent:origin?'center':'flex-end'}}>
    <View testID="vima-pin-head" style={{
      width:size,height:size,backgroundColor:color,borderColor:'#fff',borderWidth:rim,
      alignItems:'center',justifyContent:'center',borderRadius:size/2,
      borderBottomRightRadius:origin?size/2:2,
      marginBottom:origin?0:Math.round(size*0.207)-1,
      transform:origin?[]:[{rotate:'45deg'}],
    }}>
      <View style={{width:size*0.45,height:size*0.45,borderRadius:size,
        borderWidth:origin?rim:0,borderColor:'#fff',backgroundColor:origin?color:'#fff'}}/>
    </View>
  </View>;
}
