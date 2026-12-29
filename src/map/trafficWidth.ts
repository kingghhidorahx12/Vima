import type { ExpressionSpecification } from '@maplibre/maplibre-gl-style-spec';

// Sample the three Positron road interiors at whole zooms. Native styles require
// zoom at the top level, so classification happens inside each stop.
function interior(z: number, base: number, start: number, from: number, to: number) {
  const fraction = (base ** Math.max(0, z - start) - 1) / (base ** (20 - start) - 1);
  return Number((from + (to - from) * fraction).toFixed(3));
}

const stops: (number | ExpressionSpecification)[] = [];
for (let z = 6; z <= 20; z++) {
  stops.push(z, ['match', ['get', 'road_category'],
    ['motorway', 'motorway_link'], interior(z, 1.4, 6, 1.3, 30),
    ['primary', 'secondary', 'tertiary', 'trunk', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link'],
    interior(z, 1.3, 10, 2, 20),
    interior(z, 1.55, 13, 1.8, 20)]);
}

export const trafficWidth: ExpressionSpecification = ['interpolate', ['exponential', 1.3], ['zoom'], ...stops];
