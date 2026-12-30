import { Alert, Linking, Share } from 'react-native';
import type { ApiClient } from '../../services/api/client';
import type { DriverState } from '../../services/matching/contracts';

export function driverSafetySummary(state: DriverState) {
  const assignment = state.assignment;
  if (!assignment || !['ASSIGNED','ARRIVED_PICKUP','IN_PROGRESS','PAYMENT_PENDING'].includes(assignment.state)) return;
  const {name,color,plate} = state.profile.vehicle;
  return ['Estoy conduciendo con Vima', [name,color,plate].join(' · ')].join('\n');
}

type Sharing = {api:ApiClient; requestId:string; assignmentId:string};
async function changeLink({api,requestId,assignmentId}: Sharing, action:'start'|'stop') {
  try {
    const base = process.env.EXPO_PUBLIC_VIMA_API_BASE_URL;
    if (!base?.startsWith('https://')) throw Error();
    const token = await api.request({
      method:'POST', path:'/v1/passenger/share', operationalContext:'passenger',
      body:{requestId,assignmentId,action}, timeoutMs:10000,
      decode(value) {
        const data = value as {active?:boolean;token?:string};
        if (action === 'stop' && data.active === false) return;
        if (action === 'start' && data.active === true && typeof data.token === 'string' &&
            /^[A-Za-z0-9_-]{43}$/.test(data.token)) return data.token;
        throw Error();
      },
    });
    if (!token) { Alert.alert('Seguimiento desactivado'); return; }
    // The native URL implementation exposes a read-only hash.
    const url = new URL('/viaje#'+token,base);
    await Share.share({message:'Sigue mi viaje en Vima por hasta 15 minutos. No reenvíes este enlace privado.\n'+url.toString()});
  } catch {
    Alert.alert(action === 'stop' ? 'No se confirmó la desactivación' : 'No se pudo compartir',
      'Revisa tu conexión e inténtalo de nuevo. Puedes desactivar el enlace desde Seguridad.');
  }
}
export function showTripSafety(message: string, driver = false, live?: Sharing) {
  const description = driver
    ? 'Puedes compartir los datos de tu vehículo sin incluir datos del pasajero ni ubicación en vivo.'
    : live ? 'Comparte un resumen o la posición aproximada del vehículo. Tu PIN es privado.'
    : 'Comparte el recorrido, conductor y vehículo con alguien de confianza. No se incluye el PIN ni seguimiento en vivo.';
  const summary = () => { void Share.share({message}).catch(() => Alert.alert('No se pudo abrir Compartir')); };
  Alert.alert('Seguridad del viaje', description, [
    {text:'Cerrar', style:'cancel'},
    {text:driver ? 'Compartir vehículo' : 'Compartir', onPress: () => {
      if (!live) return summary();
      Alert.alert('Compartir viaje','El resumen incluye origen, destino, conductor y vehículo. El enlace solo muestra la posición aproximada.', [
        {text:'Cerrar',style:'cancel'}, {text:'Resumen',onPress:summary},
        {text:'Seguimiento',onPress:()=>Alert.alert('Enlace privado',
          'Cualquiera con el enlace podrá consultar la posición hasta 15 minutos o hasta que termine el trayecto. Renovar sesión o crear otro enlace invalida el anterior.',[
            {text:'Cancelar',style:'cancel'},
            {text:'Desactivar',onPress:()=>{void changeLink(live,'stop');}},
            {text:'Crear enlace',onPress:()=>{void changeLink(live,'start');}},
          ])},
      ]);
    }},
    {text:'Abrir 911', onPress: () => {
      void Linking.openURL('tel:911').catch(() => Alert.alert('Marca 911 desde tu teléfono'));
    }},
  ]);
}
