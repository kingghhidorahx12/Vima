import type { ExpressionSpecification } from '@maplibre/maplibre-gl-style-spec';

// Sample the three Positron road interiors at whole zooms. Native styles require
// zoom at the top level, so classification happens inside each stop.
function interior(z: number, base: number, start: number, from: number, to: number) {
  const fraction = (base ** Math.max(0, z - start) - 1) / (base ** (20 - start) - 1);
  return Number((from + (to - from) * fraction).toFixed(3));
}

const split: ExpressionSpecification = ['has', 'part_of_two_way_road'];

function measure(offset: boolean): ExpressionSpecification {
  const stops: (number | ExpressionSpecification)[] = [];
  for (let z = 6; z <= 20; z++) {
    const byClass = (motorway: number, avenue: number, street: number): ExpressionSpecification => ['match', ['get', 'road_category'],
      ['motorway', 'motorway_link'], motorway,
      ['primary', 'secondary', 'tertiary', 'trunk', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link'],
      avenue, street];
    const road = byClass(interior(z, 1.4, 6, 1.3, 30), interior(z, 1.3, 10, 2, 20),
      interior(z, 1.55, 13, 1.8, 20));
    // Each directional geometry follows traffic. Leave the pavement visible between strokes.
    const scale = Math.max(0.5, Math.min(1, (z - 9) / 9));
    const stripe = byClass(3.4 * scale, 2.6 * scale, 1.8 * scale);
    const single = byClass(4 * scale, 3.1 * scale, 2.2 * scale);
    stops.push(z, offset
      ? ['case', split, ['*', ['case', ['has', 'left_hand_traffic'], -1, 1],
        ['max', ['+', 0.25, ['*', stripe, 0.5]], ['-', ['*', road, 0.48], ['*', stripe, 0.5]]]], 0]
      : ['case', split, stripe, single]);
  }
  return ['interpolate', ['exponential', 1.3], ['zoom'], ...stops];
}

export const trafficWidth = measure(false);
export const trafficOffset = measure(true);
export const trafficColors = { clear: '#38A866', slow: '#F59626', severe: '#E6413C' };
