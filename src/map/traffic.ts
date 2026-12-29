export type TrafficLayerPreferences = { readonly traffic: boolean; readonly incidents: boolean };
export const defaultTrafficLayers: TrafficLayerPreferences = { traffic: false, incidents: false };

export function parseTrafficLayers(value: unknown): TrafficLayerPreferences {
  if (!value || typeof value !== 'object') return defaultTrafficLayers;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.traffic === 'boolean' && typeof candidate.incidents === 'boolean'
    ? { traffic: candidate.traffic, incidents: candidate.incidents } : defaultTrafficLayers;
}

export function displayKeyAvailable(value: string | undefined): boolean { return !!value?.trim(); }

export type MapLayerCapabilities = Readonly<{ traffic: boolean; incidents: boolean }>;
export function mapLayerCapabilities(displayKey: string | undefined, sources: { flow?: string; incidents?: string } = trafficTileUrls): MapLayerCapabilities {
  return { traffic: displayKeyAvailable(displayKey) && !!sources.flow,
    incidents: displayKeyAvailable(displayKey) && !!sources.incidents };
}

/** TomTom Orbis Traffic API v2. The key is sent as a scoped native request header. */
export const trafficTileUrls = {
  flow: 'https://api.tomtom.com/maps/orbis/traffic/flow/vector/tile/{z}/{x}/{y}?apiVersion=2&attributes=tags(road_category,road_subcategory,relative_speed,left_hand_traffic,road_closure,display_class,part_of_two_way_road)',
  incidents: 'https://api.tomtom.com/maps/orbis/traffic/incidents/vector/tile/{z}/{x}/{y}?apiVersion=2&attributes=tags(id,road_category,road_subcategory,icon_category,magnitude_of_delay,delay_in_seconds,left_hand_traffic,description,display_class,part_of_two_way_road)',
} as const;
