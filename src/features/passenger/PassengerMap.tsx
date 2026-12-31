import { distanceMeters } from '../../services/geospatial/placeIdentity';
import { PickupAreaLayer } from '../../map/PickupAreaLayer';
import { useRemainingRoute } from '../../map/useRemainingRoute';
import { LocalLandmarks } from '../../map/LocalLandmarks';
import type { CircleAppearance } from '../../map/models';
import { useMemo, useState } from 'react';
import { advanceAssignmentView, initialAssignmentView } from './assignmentMapView';
import { useFreshVehicleLocation } from '../../map/useFreshVehicleLocation';
import { Camera, type CameraMode, type CameraTarget, type RecenterIntent } from '../../map/Camera';
import { TrafficFlowLayer, TrafficOrder } from '../../map/TrafficFlowLayer';
import { IncidentLayer } from '../../map/IncidentLayer';
import type { IncidentDetails } from '../../map/incidentDetails';
import type { TrafficLayerPreferences } from '../../map/traffic';
import { AlternateRouteLayer, RouteLayer, type RouteLayerProps } from '../../map/RouteLayer';
import { VehicleMarker } from '../../map/DriverVehicleMarker';
import type { VehicleMotionConfig } from '../../map/vehicleMotion';
import type { RequestState } from '../../services/matching/contracts';
import type { Assignment, Place, RideQuote } from './model';
import { PassengerMapPin, PassengerUserLocation } from './PassengerMapPin';
import type { PassengerRouteFitIntent } from './usePassengerRouteFit';
import { centeredFitSidePadding, mapControlsRightFootprint, passengerPinClearance, type MapControlRail } from './mapCameraFootprint';

/** Required appearance/viewports are injected. The unfinished map design gets no production defaults. */
export interface PassengerMapConfig {
  readonly route: RouteLayerProps['appearance'];
  readonly point: CircleAppearance;
  readonly vehicle: CircleAppearance;
  readonly viewport: (quote: RideQuote | undefined, assignment: Assignment | undefined, origin: Place | null) => CameraTarget;
  readonly vehicleMotion: VehicleMotionConfig;
}
const followMotion = { duration: 520, easing: 'ease' } as const;

export function PassengerMap({ nearby, pointCategories, placingPoint, onPointPress, personalPoints, quote, alternateRoutes, assignment, requestState, origin, destination, currentLocation, home, ready, sheetHeight, topOcclusion = 0, homeBottomOcclusion, mapControlsVisible = false, centerRouteInViewport = false, searchPresentationActive,
  cameraMode = 'automatic', recenter, fitRoute, northRequest, layers, displayKeyAvailable = false, active = true, manualSelection, adjustment, config, onIncidentSelect,
  locationsOnly = false, controlsRail, bearing = 0 }: {
  nearby?: boolean; pointCategories?:readonly string[]; placingPoint?: boolean; onPointPress?:(place:Place)=>void; personalPoints?: readonly Place[]; quote?: RideQuote; alternateRoutes?: readonly RideQuote[]; assignment?: Assignment; requestState?: RequestState; origin: Place | null; destination: Place | null; currentLocation?: Place | null; home: boolean;
  ready: boolean; sheetHeight: number; topOcclusion?: number; homeBottomOcclusion?: number; mapControlsVisible?: boolean;
  locationsOnly?: boolean; controlsRail?: MapControlRail; bearing?: number;
  centerRouteInViewport?: boolean; searchPresentationActive?: boolean; cameraMode?: CameraMode;
  recenter?: RecenterIntent; fitRoute?: Omit<PassengerRouteFitIntent, 'sheetHeight'> & { sheetHeight?: number }; northRequest?: number;
  layers?: TrafficLayerPreferences; displayKeyAvailable?: boolean; active?: boolean;
  onIncidentSelect?: (details: IncidentDetails) => void;
  adjustment?: { reference: Place['coordinate']; meters: number; outside: boolean };
  manualSelection?: { lifted?: boolean; pressed?: boolean; coordinate: Place['coordinate']; kind: 'origin' | 'destination' } | null; config: PassengerMapConfig;
}) {
  const vehicle = assignment?.sample;
  const location = vehicle?.capturedAt !== undefined && !home &&
    ['ASSIGNED', 'ARRIVED_PICKUP', 'IN_PROGRESS'].includes(requestState ?? '')
    ? { coordinate: vehicle.coordinate, receivedAt: vehicle.capturedAt,
      ...(vehicle.headingKnown !== false ? { heading: vehicle.heading } : {}) } : undefined;
  const pickupPhase = ['ASSIGNED', 'ARRIVED_PICKUP'].includes(requestState ?? '');
  const remaining = useRemainingRoute(pickupPhase ? assignment?.routeToOrigin ?? quote?.route : quote?.route,
    location?.coordinate, assignment && (pickupPhase || requestState === 'IN_PROGRESS') ? assignment.id + ':' + requestState : undefined);
  const freshLocation = useFreshVehicleLocation(location);
  const view = config.viewport(quote, pickupPhase ? assignment : undefined, origin);
  const [assignmentView, setAssignmentView] = useState(initialAssignmentView);
  const freshCoordinate = freshLocation?.receivedAt === vehicle?.capturedAt &&
    freshLocation?.coordinate[0] === vehicle?.coordinate[0] && freshLocation?.coordinate[1] === vehicle?.coordinate[1]
    ? freshLocation?.coordinate : undefined;
  const nextView = advanceAssignmentView(assignmentView, assignment, requestState, view, freshCoordinate);
  if (nextView !== assignmentView) setAssignmentView(nextView);
  const phaseViewport = nextView.target ?? view;
  const phaseViewportKey = JSON.stringify(phaseViewport);
  const stableViewport = useMemo(() => JSON.parse(phaseViewportKey) as CameraTarget, [phaseViewportKey]);
  const targetValue = useMemo(() => {
    // The caller measures top chrome in the map's coordinate frame. Navigation remains
    // outside the map; the sheet contributes only its visible height.
    return { ...stableViewport, padding: { ...stableViewport.padding, top: Math.max(stableViewport.padding?.top ?? 0, topOcclusion), bottom: (stableViewport.padding?.bottom ?? 0) + sheetHeight } };
  }, [stableViewport, sheetHeight, topOcclusion]);
  // Live vehicle revisions must not reissue an identical camera command on every fix.
  const targetKey = JSON.stringify(targetValue);
  const target = useMemo(() => JSON.parse(targetKey) as typeof targetValue, [targetKey]);
  // Preserve previous non-Home recenter behavior. Normal Home uses the measured
  // search top as its bottom viewport boundary for both initial and explicit centers.
  const previousRecenterPadding = useMemo(() => ({ ...target.padding,
    bottom: (target.padding.bottom ?? 0) + 28 }), [target]);
  const centeredPadding = useMemo(() => home && homeBottomOcclusion !== undefined
    ? { ...target.padding, bottom: (target.padding.bottom ?? 0) - sheetHeight + homeBottomOcclusion }
    : previousRecenterPadding, [home, homeBottomOcclusion, target, sheetHeight, previousRecenterPadding]);
  const followX = requestState === 'IN_PROGRESS' ? location?.coordinate[0] : undefined;
  const followY = requestState === 'IN_PROGRESS' ? location?.coordinate[1] : undefined;
  const follow = useMemo<CameraTarget | undefined>(() => followX === undefined || followY === undefined ? undefined : {
    center: [followX, followY], zoom: 15, padding: target.padding,
  }, [followX, followY, target.padding]);
  const homeTarget = useMemo(() => home ? { ...target, padding: centeredPadding } : target,
    [home, target, centeredPadding]);
  const safetyMargin = fitRoute?.safetyMargin ?? 0;
  const horizontalFitPadding = Math.max(target.padding.left ?? 0, target.padding.right ?? 0, passengerPinClearance.side + safetyMargin);
  const rightFitPadding = mapControlsVisible ? Math.max(horizontalFitPadding,
    mapControlsRightFootprint + passengerPinClearance.side) : horizontalFitPadding;
  const fitPadding = { ...target.padding,
    top: (target.padding.top ?? 0) + passengerPinClearance.top + safetyMargin,
    bottom: (target.padding.bottom ?? 0) - sheetHeight + (fitRoute?.sheetHeight ?? sheetHeight) +
      passengerPinClearance.bottom + safetyMargin +
      (fitRoute?.confirmationBottomPadding ?? 0),
    left: horizontalFitPadding, right: rightFitPadding };
  if (safetyMargin > 0 && fitRoute) {
    // The measured sheet/chrome already excludes the covered map. Pin artwork,
    // safety gap and the historical confirmation bias share that edge clearance;
    // summing all three needlessly shrinks an already compact visible viewport.
    const topClearance = Math.max(passengerPinClearance.top, safetyMargin);
    const bottomClearance = Math.max(passengerPinClearance.bottom, safetyMargin, fitRoute?.confirmationBottomPadding ?? 0);
    const sideClearance = Math.max(passengerPinClearance.side, safetyMargin);
    const rightRail = !centerRouteInViewport || mapControlsVisible ? mapControlsRightFootprint : 0;
    const left = Math.max(target.padding.left ?? 0, sideClearance);
    const right = Math.max(target.padding.right ?? 0, rightRail + sideClearance);
    const verticalClearance = Math.max(topClearance, bottomClearance);
    // In the review and comparison, the sheet and chrome bound the usable area.
    // Mirror the rail clearance so reserving the controls cannot shift the fit left.
    fitPadding.top = (target.padding.top ?? 0) + (centerRouteInViewport && !locationsOnly ? verticalClearance : topClearance);
    fitPadding.bottom = (stableViewport.padding?.bottom ?? 0) + (fitRoute?.sheetHeight ?? sheetHeight) +
      (centerRouteInViewport && !locationsOnly ? verticalClearance : bottomClearance);
    if (centerRouteInViewport) {
      const side = Math.max(left, target.padding.right ?? 0);
      fitPadding.left = fitPadding.right = side;
      // With a rotated map, keep the conservative rail allowance. Native still owns the bounds and zoom.
      const northUp = Math.abs(((bearing % 360) + 540) % 360 - 180) < 1;
      if (mapControlsVisible) {
        const maximum = Math.max(side, right);
        fitPadding.left = fitPadding.right = controlsRail && fitRoute.viewportSize && northUp
          ? centeredFitSidePadding(fitRoute.coordinates, fitRoute.viewportSize, fitPadding, controlsRail, side, maximum)
          : maximum;
      }
    } else {
      fitPadding.left = left;
      fitPadding.right = right;
    }
  }
  const fitSize = safetyMargin > 0 ? fitRoute?.viewportSize : undefined;
  // An intermediate/occluded layout must never send impossible padding to MapLibre.
  // The next settled geometry issues a fresh intent instead of shrinking safe margins.
  const fitHasRoom = !fitSize || fitSize.height > fitPadding.top + fitPadding.bottom &&
    fitSize.width > fitPadding.left + fitPadding.right;
  const visibleOrigin = !searchPresentationActive && !home ? origin ?? quote?.origin : null;
  const manualOrigin = manualSelection?.kind === 'origin' ? manualSelection.coordinate : null;
  const samePosition = (coordinate: Place['coordinate']) => currentLocation?.coordinate[0] === coordinate[0]
    && currentLocation.coordinate[1] === coordinate[1];
  // A fresh vehicle at pickup already marks the meeting point. Never move either coordinate.
  const meeting = pickupPhase && visibleOrigin && freshCoordinate &&
    distanceMeters(visibleOrigin.coordinate, freshCoordinate) <= 12;
  const showCurrentLocation = !!currentLocation && !(visibleOrigin && samePosition(visibleOrigin.coordinate))
    && !(manualOrigin && samePosition(manualOrigin));
  return <>
    <Camera target={ready ? follow ?? homeTarget : undefined} motion={follow ? followMotion : undefined} recenterPadding={ready ? centeredPadding : undefined} northRequest={ready ? northRequest : undefined}
      mode={searchPresentationActive ? 'search-locked' : cameraMode}
      recenter={ready ? recenter : undefined} fitRoute={ready && fitRoute && fitHasRoom ? { ...fitRoute, padding: fitPadding } : undefined} />
    {ready && adjustment ? <PickupAreaLayer {...adjustment} /> : null}
    {ready && (placingPoint || (home && !searchPresentationActive)) ? <LocalLandmarks categories={pointCategories} onSelect={placingPoint ? undefined : onPointPress} personal={personalPoints} center={currentLocation?.coordinate} /> : null}
    {(displayKeyAvailable) ? <TrafficOrder /> : null}
    {displayKeyAvailable ? <TrafficFlowLayer enabled={!!layers?.traffic} /> : null}
    {displayKeyAvailable ? <IncidentLayer enabled={!!layers?.incidents} onSelect={onIncidentSelect} /> : null}
    {!searchPresentationActive ? alternateRoutes?.map(option => <AlternateRouteLayer key={option.id}
      id={'passenger-alternative-' + option.id} data={option.route} width={config.route.width} />) : null}
    {!searchPresentationActive ? <VehicleMarker key={assignment?.id} id="passenger-assigned-vehicle"
      location={location} sequence={vehicle?.sequence ?? 0} /> : null}
    {!searchPresentationActive && requestState !== 'PAYMENT_PENDING' && requestState !== 'COMPLETED' && remaining ? <RouteLayer beforeId="passenger-assigned-vehicle-acquisition" id="passenger-route" data={remaining}
      activeTone="accentBlue" state="active" appearance={config.route} active={active} /> : null}

    {showCurrentLocation ? <PassengerUserLocation place={currentLocation!} active={active} /> : null}
    {visibleOrigin && !meeting ? <PassengerMapPin place={visibleOrigin} kind="origin" /> : null}
    {!searchPresentationActive && (quote?.destination ?? destination) ? <PassengerMapPin place={(quote?.destination ?? destination)!} kind="destination" nearby={nearby} /> : null}
    {manualSelection ? <PassengerMapPin place={{ id: 'manual-selection', name: '', address: '', coordinate: manualSelection.coordinate }}
      lifted={manualSelection.lifted} pressed={manualSelection.pressed} kind={manualSelection.kind} /> : null}
  </>;
}
