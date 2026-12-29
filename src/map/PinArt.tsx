import { View } from 'react-native';

export const pinColor = (origin:boolean) => origin ? '#4359CF' : '#008861';

export function PinArt({origin,small=false,invalid=false}:{origin:boolean;small?:boolean;invalid?:boolean}) {
  const color=invalid?'#C23445':pinColor(origin);
  const diameter=small?16:24;
  const core=small?6:9;
  return <View testID="vima-pin-art" accessible={false} style={{width:small?20:30,height:small?24:36,alignItems:'center'}}>
    <View style={{position:'absolute',bottom:0,width:small?4:6,height:small?12:18,
      backgroundColor:color,borderRadius:3,borderWidth:1,borderColor:'#fff'}}/>
    <View testID="vima-pin-head" style={{width:diameter,height:diameter,borderRadius:diameter/2,backgroundColor:color,
      borderWidth:small?1.5:2,borderColor:'#fff',alignItems:'center',justifyContent:'center'}}>
      <View style={{width:core,height:core,backgroundColor:'#fff',borderRadius:origin?core:1.5,
        transform:[{rotate:origin?'0deg':'45deg'}]}}/>
    </View>
  </View>;
}
