import type { MapProps } from '@maplibre/maplibre-react-native';
import positron from './styles/positron.json' with { type: 'json' };
import { developmentDemoStyle } from './style.ts';

/** Approved Passenger palette, applied only to the bundled Positron style. */
const paintById: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  background: { 'background-color': '#F7F5ED' },
  landuse_residential: { 'fill-color': '#F2EEE3' },
  building: { 'fill-color': ['interpolate', ['linear'], ['zoom'], 14, '#F2EEE3', 17, '#E6DCCB'],
    'fill-outline-color': '#D8CCB9' },
  park: { 'fill-color': '#BFDFC4' },
  water: { 'fill-color': '#A4D0EE' },
  waterway: { 'line-color': '#8AC1E5' },
  road_area_pier: { 'fill-color': '#F7F8F7' },
  road_pier: { 'line-color': '#F7F8F7' },
  highway_path: { 'line-color': '#F5F6F7' },
  highway_minor: { 'line-color': '#FFFEF9' },
  highway_major_casing: { 'line-color': '#DBC7AD' },
  highway_major_inner: { 'line-color': '#F9E7CB' },
  highway_major_subtle: { 'line-color': '#EDDDC4' },
  highway_motorway_casing: { 'line-color': '#D7BB91' },
  highway_motorway_inner: { 'line-color': '#FBE1B6' },
  highway_motorway_subtle: { 'line-color': '#EBD2AA' },
  highway_motorway_bridge_casing: { 'line-color': '#D7BB91' },
  highway_motorway_bridge_inner: { 'line-color': '#FBE1B6' },
  tunnel_motorway_casing: { 'line-color': '#DBC7AD' },
  tunnel_motorway_inner: { 'line-color': '#F1DFBF' },
};

// OpenMapTiles landcover has class/subclass; landuse has class. Keep the distant
// appearance and add detail only as the actual vector tiles reveal it.
const zoomStrength = (factor = 1) => [
  'interpolate', ['linear'], ['zoom'],
  12, 0, 13, 0.45 * factor, 14, 0.8 * factor,
  15, 0.95 * factor, 16, factor,
] as const;

const woodColor = [
  'interpolate', ['linear'], ['zoom'],
  12, '#ECF6EF', 13, '#E3F2E6', 14, '#DBEFE0',
  15, '#CFE9D3', 16, '#CFE9D3',
] as const;

const polygonFilter = ['match', ['geometry-type'], ['MultiPolygon', 'Polygon'], true, false] as const;
const landcover = (id: string, className: string, color: unknown, factor = 1) => ({
  id, type: 'fill' as const, source: 'openmaptiles', 'source-layer': 'landcover',
  minzoom: 12,
  filter: ['all', polygonFilter, ['==', ['get', 'class'], className]],
  paint: { 'fill-color': color, 'fill-opacity': zoomStrength(factor) },
});

const closeLandcover = [
  landcover('landcover_grass', 'grass', [
    'step', ['zoom'], '#ECF6EF', 14,
    ['match', ['get', 'subclass'],
      ['garden', 'park', 'recreation_ground', 'golf_course'], '#CFE9D3', '#ECF6EF'],
  ]),
  landcover('landcover_farmland', 'farmland', '#ECF6EF', 0.55),
  landcover('landcover_wetland', 'wetland', '#D8EEDB', 0.75),
  {
    id: 'landuse_recreation', type: 'fill' as const, source: 'openmaptiles',
    'source-layer': 'landuse', minzoom: 15,
    filter: ['all', polygonFilter,
      ['match', ['get', 'class'],
        ['pitch', 'playground', 'stadium', 'theme_park', 'zoo', 'cemetery'], true, false]],
    paint: {
      'fill-color': '#CFE9D3',
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 15, 0.4, 16, 0.65],
    },
  },
];

const layers = positron.layers.flatMap((layer): Record<string, unknown>[] => {
  // Below water, roads and labels; no source/filter or ordering change to those layers.
  if (layer.id === 'water') return [
    ...closeLandcover,
    { ...layer, paint: { ...layer.paint, ...paintById.water } },
  ];
  if (layer.id === 'landcover_wood') return [{
    ...layer, paint: { ...layer.paint, 'fill-color': woodColor },
  }];
  return [paintById[layer.id]
    ? { ...layer, paint: { ...layer.paint, ...paintById[layer.id] } } : layer];
});

export const passengerBasemap = {
  ...positron,
  sources: { ...positron.sources, openmaptiles: { ...positron.sources.openmaptiles,
    attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> · <a href="https://openmaptiles.org">© OpenMapTiles</a> · ' +
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · ' +
      '<a href="https://github.com/openmaptiles/positron-gl-style">Positron / CartoDB (Stamen, Paul Norman), colores adaptados por Vima</a>',
  } },
  layers,
} as unknown as Exclude<MapProps['mapStyle'], string>;

const darkPaintById: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  background: { 'background-color': '#0B0F0E' },
  landuse_residential: { 'fill-color': '#121816' },
  building: { 'fill-color': '#18201D', 'fill-outline-color': '#26302C' },
  park: { 'fill-color': '#173323' },
  landcover_wood: { 'fill-color': '#173323' },
  landcover_grass: { 'fill-color': '#193A28' },
  landcover_farmland: { 'fill-color': '#172B20' },
  landcover_wetland: { 'fill-color': '#17342A' },
  landuse_recreation: { 'fill-color': '#193A28' },
  water: { 'fill-color': '#173451' },
  waterway: { 'line-color': '#24527C' },
  road_area_pier: { 'fill-color': '#18201D' }, road_pier: { 'line-color': '#26302C' },
  highway_path: { 'line-color': '#26302C' }, highway_minor: { 'line-color': '#303A36' },
  highway_major_casing: { 'line-color': '#2E2A21' }, highway_major_inner: { 'line-color': '#63523A' },
  highway_major_subtle: { 'line-color': '#443B2B' }, highway_motorway_casing: { 'line-color': '#2E2A21' },
  highway_motorway_inner: { 'line-color': '#806847' }, highway_motorway_subtle: { 'line-color': '#514430' },
  highway_motorway_bridge_casing: { 'line-color': '#2E2A21' }, highway_motorway_bridge_inner: { 'line-color': '#806847' },
  tunnel_motorway_casing: { 'line-color': '#2E2A21' }, tunnel_motorway_inner: { 'line-color': '#63523A' },
};

const darkLayers = (passengerBasemap as unknown as { layers: Record<string, unknown>[] }).layers.map((layer) => {
  const paint = layer.paint as Record<string, unknown> | undefined;
  const type = layer.type;
  const labelPaint = type === 'symbol' && paint ? {
    ...(Object.hasOwn(paint, 'text-color') ? { 'text-color': '#D9DDDC' } : {}),
    ...(Object.hasOwn(paint, 'text-halo-color') ? { 'text-halo-color': '#0B0F0E' } : {}),
  } : undefined;
  const local = darkPaintById[layer.id as string];
  return local || labelPaint ? { ...layer, paint: { ...paint, ...local, ...labelPaint } } : layer;
});

/** Global dark palette over the same bundled, known OpenMapTiles schema. */
export const darkVimaBasemap = {
  ...passengerBasemap, layers: darkLayers,
} as unknown as Exclude<MapProps['mapStyle'], string>;

/** Explicit custom styles remain authoritative; never guess another provider's schema. */
export function resolveBasemapStyle(url: string, variant: 'light' | 'dark' = 'light'): MapProps['mapStyle'] {
  return url === developmentDemoStyle ? variant === 'dark' ? darkVimaBasemap : passengerBasemap : url;
}
