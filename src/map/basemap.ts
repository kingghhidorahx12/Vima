import type { MapProps } from '@maplibre/maplibre-react-native';
import positron from './styles/positron.json' with { type: 'json' };
import { developmentDemoStyle } from './style.ts';

/** Approved Passenger palette, applied only to the bundled Positron style. */
const paintById: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  background: { 'background-color': '#EDF2F8' },
  landuse_residential: { 'fill-color': '#DCE6F2' },
  building: { 'fill-color': ['interpolate', ['linear'], ['zoom'], 14, '#E4EDF7', 17, '#F3F7FC'],
    'fill-outline-color': '#D0DDED' },
  park: { 'fill-color': '#B8E6BE' },
  water: { 'fill-color': '#8AD2F5' },
  waterway: { 'line-color': '#73BDE4' },
  road_area_pier: { 'fill-color': '#F7F8F7' },
  road_pier: { 'line-color': '#F7F8F7' },
  highway_path: { 'line-color': '#F8FBFF' },
  highway_minor: { 'line-color': '#FFFFFF' },
  highway_major_casing: { 'line-color': '#A6BDDA' },
  highway_major_inner: { 'line-color': '#FFFFFF' },
  highway_major_subtle: { 'line-color': '#C3D4E9' },
  highway_motorway_casing: { 'line-color': '#8EAACB' },
  highway_motorway_inner: { 'line-color': '#F9FCFF' },
  highway_motorway_subtle: { 'line-color': '#B2C6E0' },
  highway_motorway_bridge_casing: { 'line-color': '#8EAACB' },
  highway_motorway_bridge_inner: { 'line-color': '#F9FCFF' },
  tunnel_motorway_casing: { 'line-color': '#B6CCE2' },
  tunnel_motorway_inner: { 'line-color': '#E9F1FA' },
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
  // Only tagged polygons. Never infer individual businesses from zoning.
  ...(['commercial','retail','school','hospital'] as const).map((kind, i) => ({
    id: 'landuse_' + kind, type:'fill' as const, source:'openmaptiles', 'source-layer':'landuse',
    minzoom: 14, filter:['all', polygonFilter, ['==',['get','class'],kind]],
    paint:{'fill-color':['#E6DDF4','#EBDFF2','#CBDFFB','#F9DDE2'][i],
      'fill-opacity':['interpolate',['linear'],['zoom'],14,0,16,0.7]},
  })),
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
  // A short offset of the actual building footprints adds relief without a 3D camera.
  if (layer.id === 'building') return [
    { ...layer, id: 'building_shadow', paint: {
      'fill-color': '#7593B4', 'fill-translate': [0.75, 1.5], 'fill-translate-anchor': 'viewport',
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 15, 0.18, 17, 0.28],
    } },
    { ...layer, paint: { ...layer.paint, ...paintById.building } },
  ];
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
  background: { 'background-color': '#0A2030' },
  landuse_residential: { 'fill-color': '#0B2537' },
  building_shadow: { 'fill-color': '#010B15' },
  building: { 'fill-color': '#15344A', 'fill-outline-color': '#17384D' },
  park: { 'fill-color': '#104637' },
  landcover_wood: { 'fill-color': '#103D33' },
  landcover_grass: { 'fill-color': '#124435' },
  landcover_farmland: { 'fill-color': '#123330' },
  landcover_wetland: { 'fill-color': '#113A39' },
  landuse_commercial: { 'fill-color': '#292F50' },
  landuse_retail: { 'fill-color': '#332D50' },
  landuse_school: { 'fill-color': '#173E60' },
  landuse_hospital: { 'fill-color': '#483043' },
  landuse_recreation: { 'fill-color': '#164837' },
  water: { 'fill-color': '#125B82' },
  waterway: { 'line-color': '#22749E' },
  road_area_pier: { 'fill-color': '#15344A' }, road_pier: { 'line-color': '#35546B' },
  highway_path: { 'line-color': '#2E5068' }, highway_minor: { 'line-color': '#3A617D' },
  highway_major_casing: { 'line-color': '#264962' }, highway_major_inner: { 'line-color': '#6F96AF' },
  highway_major_subtle: { 'line-color': '#456982' }, highway_motorway_casing: { 'line-color': '#2D536B' },
  highway_motorway_inner: { 'line-color': '#8BACBF' }, highway_motorway_subtle: { 'line-color': '#52768D' },
  highway_motorway_bridge_casing: { 'line-color': '#2D536B' }, highway_motorway_bridge_inner: { 'line-color': '#8BACBF' },
  tunnel_motorway_casing: { 'line-color': '#264962' }, tunnel_motorway_inner: { 'line-color': '#53758F' },
};

const darkLayers = (passengerBasemap as unknown as { layers: Record<string, unknown>[] }).layers.map((layer) => {
  const paint = layer.paint as Record<string, unknown> | undefined;
  const type = layer.type;
  const labelPaint = type === 'symbol' && paint ? {
    ...(Object.hasOwn(paint, 'text-color') ? { 'text-color': '#EFF6FC' } : {}),
    ...(Object.hasOwn(paint, 'text-halo-color') ? { 'text-halo-color': '#061926' } : {}),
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
