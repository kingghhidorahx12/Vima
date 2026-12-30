import { Alert, Linking, Share } from 'react-native';
import type { DriverState } from '../../services/matching/contracts';

export function driverSafetySummary(state: DriverState) {
  const assignment = state.assignment;
  if (!assignment || !['ASSIGNED','ARRIVED_PICKUP','IN_PROGRESS','PAYMENT_PENDING'].includes(assignment.state)) return;
  const {name,color,plate} = state.profile.vehicle;
  return ['Estoy conduciendo con Vima', [name,color,plate].join(' · ')].join('\n');
}

export function showTripSafety(message: string, driver = false) {
  const description = driver
    ? 'Puedes compartir los datos de tu vehículo sin incluir datos del pasajero ni ubicación en vivo.'
    : 'Comparte el recorrido, conductor y vehículo con alguien de confianza. No se incluye el PIN ni seguimiento en vivo.';
  Alert.alert('Seguridad del viaje', description, [
    {text:'Cerrar', style:'cancel'},
    {text:driver ? 'Compartir vehículo' : 'Compartir viaje', onPress: () => {
      void Share.share({message}).catch(() => Alert.alert('No se pudo abrir Compartir'));
    }},
    {text:'Abrir 911', onPress: () => {
      void Linking.openURL('tel:911').catch(() => Alert.alert('Marca 911 desde tu teléfono'));
    }},
  ]);
}
