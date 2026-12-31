import type { ImageSourcePropType } from 'react-native';

/** Model art matches both the vehicle model and paint. */
export function vehicleIllustration(vehicle: { name: string; color: string }): ImageSourcePropType | undefined {
  if (vehicle.name.trim().toLowerCase() === 'honda city 2020' && vehicle.color.trim().toLowerCase() === 'azul marino') {
    return require('../../../assets/driver/honda-city-2020-blue.webp') as ImageSourcePropType;
  }
}
