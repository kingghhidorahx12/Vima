import { useEffect, useMemo, useRef, useState } from 'react';
import type { RouteFitIntent } from '../../map/Camera';
import { normalizeCoordinate } from '../../map/models.ts';
import type { Place, RideQuote } from './model';

/** Minimum edge clearance, shared with pin/control clearance rather than added again. */
export const passengerRouteSafetyMargin = 28;

export interface PassengerRouteFitIntent extends RouteFitIntent {
  /** Actual settled sheet viewport, captured with this intent (not a percentage estimate). */
  readonly sheetHeight: number;
  /** Confirmation's bottom minimum, shared with safety clearance in equivalent later fits. */
  readonly confirmationBottomPadding: number;
  readonly safetyMargin?: number;
  readonly viewportSize?: { width: number; height: number };
}

/** Camera-only validation. Does not alter or normalize the provider's route payload. */
export function routeFitCandidate(quote: RideQuote | undefined, origin: Place | null, destination: Place | null) {
  if (!quote?.id || !origin || !destination || quote.origin?.id !== origin.id || quote.destination?.id !== destination.id) return undefined;
  try {
    const start = normalizeCoordinate(origin.coordinate); const end = normalizeCoordinate(destination.coordinate);
    if (JSON.stringify(quote.origin.coordinate) !== JSON.stringify(start) ||
      JSON.stringify(quote.destination.coordinate) !== JSON.stringify(end)) return undefined;
    const geometry = quote.route.geometry;
    if (geometry.type !== 'LineString' && geometry.type !== 'MultiLineString') return undefined;
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
    if (!lines.length || lines.some(line => line.length < 2)) return undefined;
    const coordinates = [start, ...lines.flat().map(normalizeCoordinate), end];
    return { coordinates, key: JSON.stringify([quote.id, origin.id, start, destination.id, end, geometry]) };
  } catch { return undefined; }
}

export function locationFitCandidate(origin: Place | null, destination: Place | null) {
  if (!origin || !destination) return undefined;
  try {
    const coordinates = [normalizeCoordinate(origin.coordinate), normalizeCoordinate(destination.coordinate)];
    return { key: JSON.stringify(coordinates), coordinates };
  } catch { return undefined; }
}

export function usePassengerRouteFit({ quote, origin, destination, comparison, locationsOnly = false, reviewing, confirming, searchActive, ready,
  measuredSheetHeight, confirmationRequest, matching = false, viewport, userControlled = false, recenterRequest }: {
  quote?: RideQuote; origin: Place | null; destination: Place | null; comparison?: readonly RideQuote[]; locationsOnly?: boolean;
  reviewing: boolean; confirming: boolean; searchActive: boolean; ready: boolean;
  measuredSheetHeight?: number; confirmationRequest?: number;
  matching?: boolean; phase?: string; userControlled?: boolean; recenterRequest?: number;
  viewport?: { width: number; height: number; topOcclusion: number };
}): PassengerRouteFitIntent | undefined {
  const candidate = useMemo(() => {
    if (locationsOnly) return locationFitCandidate(origin, destination);
    if (comparison?.length) {
      const routes = comparison.map(option => routeFitCandidate(option, origin, destination)).filter(option => !!option);
      if (routes.length > 1) return { key: JSON.stringify(routes.map(option => option.key)), coordinates: routes.flatMap(option => option.coordinates) };
    }
    return routeFitCandidate(quote, origin, destination);
  }, [quote, origin, destination, comparison, locationsOnly]);
  const lastToken = useRef<string | undefined>(undefined);
  const serial = useRef(0);
  const [issued, setIssued] = useState<{ token: string; intent: PassengerRouteFitIntent }>();
  const key = candidate && !searchActive && (reviewing ? `review:${candidate.key}`
    : (confirming && confirmationRequest || matching) ? `route:${candidate.key}` : undefined);
  // Only settled, measured geometry authorizes another fit. Re-renders, animation
  // frames and GPS samples never create intents. Product pin review also waits for the visible viewport.
  const fitVisibleViewport = !reviewing || locationsOnly;
  const geometry = fitVisibleViewport && viewport ? JSON.stringify([
    viewport.width, viewport.height, viewport.topOcclusion, measuredSheetHeight,
  ].map(value => Math.round(value ?? 0))) : '';
  const viewportWidth = viewport?.width; const viewportHeight = viewport?.height;
  // CONFIRM/REQUESTING/MATCHING share a fit if their real occupied viewport is
  // unchanged. A state label is not a new camera command. Their 28 dp bottom
  // requirements are the same minimum clearance (not additive margins).
  const token = key ? `${key}:${geometry}:confirmation:${reviewing ? 0 : confirmationRequest ?? 0}:recenter:${recenterRequest ?? 0}` : undefined;
  useEffect(() => {
    if (!token || !key || !candidate || !ready || userControlled || measuredSheetHeight === undefined ||
      !Number.isFinite(measuredSheetHeight) || measuredSheetHeight <= 0 || lastToken.current === token) return;
    lastToken.current = token;
    setIssued({ token, intent: { sequence: ++serial.current, coordinates: candidate.coordinates,
      sheetHeight: measuredSheetHeight, confirmationBottomPadding: confirming ? 28 : 0,
      ...(viewportWidth !== undefined && viewportHeight !== undefined ? { viewportSize: { width: viewportWidth, height: viewportHeight } } : {}),
      ...(fitVisibleViewport ? { safetyMargin: passengerRouteSafetyMargin } : {}) } });
  }, [candidate, key, token, measuredSheetHeight, ready, confirming, fitVisibleViewport, userControlled, viewportWidth, viewportHeight]);
  return ready && !userControlled && token && issued?.token === token ? issued.intent : undefined;
}
