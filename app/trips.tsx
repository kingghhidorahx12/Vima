import { Redirect, type Href } from 'expo-router';
import { PassengerActivityScreen } from '../src/features/history/PassengerActivityScreen';

export default function PassengerTripsRoute() {
  if (process.env.EXPO_PUBLIC_VIMA_AUTH_MODE !== 'product') return <Redirect href={'/passenger' as Href} />;
  return <PassengerActivityScreen view="trips" />;
}
