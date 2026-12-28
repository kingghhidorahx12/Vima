import type { PassengerTrip } from './model.ts';

export function tripSummary(trip: PassengerTrip) {
  const a = trip.assignment;
  if (!a || !['ASSIGNED','ARRIVED_PICKUP','IN_PROGRESS'].includes(trip.requestState ?? '')) return;
  const { vehicle, driver } = a;
  return ['Mi viaje en Vima', 'De ' + trip.quote.origin.name + ' a ' + trip.quote.destination.name,
    'Conduce ' + driver.name, [vehicle.name, vehicle.color, vehicle.plate].join(' · ')].join('\n');
}
