import { JourneyLoading, LoadingLines, VimaBusy } from '../../motion/JourneyLoading';
import { landmarkArtwork } from '../../map/landmarkArtwork';
import { useJourneyPanel } from '../../design/components/useJourneyPanel';
import { HorizonGlass, RideBackdrop, panelGeometry } from '../../design/components/RideBackdrop';
import { accessLabel, parsePoint, stopForPoint, type CatalogPoint } from '../../services/geospatial/pointCatalog';
import { reviewQueue } from '../../services/geospatial/reviewQueue';
import { pointGroups, searchPoints } from '../../services/geospatial/pointSearch';
import { usePublishPoints } from '../../services/storage/sharedPoints';
import { usePersonalPoints, pointTypes } from '../../services/storage/personalPoints';
import { pickupDistanceMeters, pickupAdjustmentMaxMeters, withinPickupArea } from '../../services/geospatial/pickup';
import { PinArt } from '../../map/PinArt';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, AppState, BackHandler, Image, Keyboard, Linking, Modal, Pressable, ScrollView, StyleSheet, TextInput, View, type ImageSourcePropType } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { VimaMapRef } from '../../map/VimaMap';
import type { RecenterIntent } from '../../map/Camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { VimaGlyph, type VimaGlyphName } from '../../design/components/VimaGlyph';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaNotice } from '../../design/components/VimaNotice';
import { createRideSheetInteraction } from '../../design/components/VimaRideSheet';
import { rideSheetGeometry, type SheetSnap } from '../../design/components/rideSheetGeometry';
import { VimaText } from '../../design/primitives';
import { textStyle, interFamilies } from '../../design/typography';
import { visualTokens as t } from '../../design/tokens';
import { passengerControlShadow, passengerSurfaces as surfaces, usePassengerPresentation } from '../../design/presentation';
import { useVimaTheme } from '../../design/themes';
import { elevationStyle } from '../../design/themes/light';
import { semanticHaptics } from '../../motion/haptics';
import { SearchInputGlow, SearchPulse, useSearchCycle } from '../../motion/SearchPulse';
import { VimaLaunchSurface } from '../../motion/VimaLaunchSurface';
import { motionDistances, motionTimings } from '../../motion/timing';
import { MapQuickActions } from './MapQuickActions';
import { PassengerMap, type PassengerMapConfig } from './PassengerMap';
import { RouteNotices, RouteSelectionSummary } from './RouteChoices';
import { RouteMapOptions } from './RouteMapOptions';
import { PassengerRideShell } from './PassengerRideShell';
import { PassengerBottomNavigation, bottomNavigationHeight } from './PassengerBottomNavigation';
import { routeFitCandidate, locationFitCandidate, usePassengerRouteFit } from './usePassengerRouteFit';
import { isMatching, validDraft, type Assignment, type OriginStatus, type PassengerGateway, type Place, type RideQuote } from './model';
import { usePassengerFlow } from './usePassengerFlow';
import { matchingPolicy } from './matchingPolicy';
import { passengerErrorMessage } from './passengerErrors';
import type { PlaceSuggestion } from '../../services/geospatial/contracts';
import { locationRecenterZoom, normalizeCoordinate, type Coordinate } from '../../map/models';
import { defaultTrafficLayers, displayKeyAvailable, type TrafficLayerPreferences } from '../../map/traffic';
import { mapLayerStorage } from '../../services/storage/mapLayers';
import { MapControls } from './MapControls';
import { MapCompass } from './MapCompass';
import { VimaThemeToggle } from '../../design/components/VimaThemeToggle';
import { mapControlsHeight, mapControlsRightInset, passengerMapInset } from './mapCameraFootprint';
import { useLocationVisibility } from '../../map/useLocationVisibility';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { PassengerScenePresence } from '../../motion/PassengerScenePresence';
import { usePressFeedback } from '../../motion/usePressFeedback';
import { PlaceThumbnail } from './PlaceThumbnail';
import { mapPersonality } from '../../motion/mapPersonality';
import { IncidentCard } from './IncidentCard';
import type { IncidentDetails } from '../../map/incidentDetails';
import { SearchEntranceRegistry } from './searchEntrance';
import { useApproach } from '../../map/useApproach';
import { vehicleIllustration } from '../../design/components/vehicleIllustration';
import { DestinationSummary, JourneyClosure, JourneyStatus } from './PassengerJourneySummary';

export interface PassengerBoundaries {
  readonly account?: () => void;
  readonly trips?: () => void;
  readonly payments?: () => void;
  readonly tripSafety?: (trip: import('./model').PassengerTrip) => void;
  readonly communicationAvailable?: boolean;
  readonly renderRestoration?: (state: { ready: boolean; error?: Error; offline: boolean; retry: () => void }) => ReactNode;
  readonly schedule?: (quote: RideQuote | undefined) => void;
  readonly call: (assignment: Assignment) => void;
  readonly safety: (assignment: Assignment) => void;
  readonly vehicleImage?: ImageSourcePropType;
}
export interface PassengerScreenProps {
  readonly gateway: PassengerGateway;
  readonly mapConfig: PassengerMapConfig;
  readonly boundaries: PassengerBoundaries;
  /** Disable only when the host already applies every safe-area inset. */
  readonly inset?: boolean;
  readonly onOpenSavedPlacesHandled?: () => void;
}

const confirmationPillTop = 12;
const confirmationPillHeight = 40;
const homeSearchHeight = 44;
const passengerPanelTopRadius = 40;
const homeCardInset = 10;
const homeCardBottomGap = 20;
const homeCardCrownTop = 40;
const homeCardCrownHeight = panelGeometry.crownHeight;
const homeShortcutSize = 44;

export function PassengerScreen({ gateway, mapConfig, boundaries, inset = true, onOpenSavedPlacesHandled }: PassengerScreenProps) {
  const flow = usePassengerFlow(gateway);
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  const safeArea = useSafeAreaInsets();
  const topInset = inset ? safeArea.top : 0;
  const bottomInset = inset ? safeArea.bottom : 0;
  // The map now extends behind the status bar. Shift only the safe chrome and preserve
  // the former sheet/fit coordinate frame below the old top inset and 4 dp gap.
  const topFrameShift = topInset + 4;
  const chromeBottom = 8 + 48;
  const [mapLayoutNavHeight, setMapLayoutNavHeight] = useState<number>();
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  const [height, setHeight] = useState(0);
  const [mapWidth, setMapWidth] = useState(0);
  const [measuredRouteCards, setMeasuredRouteCards] = useState<{ key: string; height: number }>();
  const [visibleSheetMeasure, setVisibleSheetMeasure] = useState<{ key: string; height: number }>();
  const nativeMap = useRef<VimaMapRef>(null);
  const cameraRevision = useRef(0);
  const [settledCamera, setSettledCamera] = useState<number | undefined>(0);
  const homeSearchPress = usePressFeedback();
  const errorPress = usePressFeedback();
  const backPress = usePressFeedback();
  const locationErrorPress = usePressFeedback();
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [mapUserControlled, setMapUserControlled] = useState(false);
  const [mapBearing, setMapBearing] = useState(0);
  const [northRequest, setNorthRequest] = useState<number>();
  const [mapLayers, setMapLayers] = useState<TrafficLayerPreferences>(defaultTrafficLayers);
  const [layersOpen, setLayersOpen] = useState(false);
  const [incident, setIncident] = useState<IncidentDetails | null>(null);
  const [recenter, setRecenter] = useState<RecenterIntent>();
  const [routeFitRequestId, setRouteFitRequestId] = useState<number>();
  const [routeRecenterRequest, setRouteRecenterRequest] = useState<number>();
  const routeFitSerial = useRef(0);
  const [recentering, setRecentering] = useState(false);
  const [centered, setCentered] = useState(false);
  const centerAttempt=useRef(0);
  const pendingCenter = useRef<Coordinate | null>(null);
  const [searchEntrance] = useState(() => new SearchEntranceRegistry());
  useEffect(() => { if (!centered) return; const timer = setTimeout(() => setCentered(false), mapPersonality.feedbackMs); return () => clearTimeout(timer); }, [centered]);
  useEffect(() => { if (!recentering) return; const timer = setTimeout(() => { pendingCenter.current = null; setRecentering(false); }, mapPersonality.feedbackMs * 2); return () => clearTimeout(timer); }, [recentering]);
  const hasDisplayKey = displayKeyAvailable(process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY);
  useEffect(() => {
    let active = true;
    void mapLayerStorage.read().then((stored) => { if (active) setMapLayers(stored); });
    return () => { active = false; };
  }, []);
  const [searchAction, setSearchAction] = useState<'results' | 'map' | 'contribute-map' | 'contribute-form' | 'contribute-done'>('results');
  useEffect(() => {
    if (!flow.field) searchEntrance.mark(null, []);
    else if (flow.search.trim() && searchAction === 'results') searchEntrance.mark(flow.field, flow.places);
  }, [flow.field, flow.search, flow.places, searchAction, searchEntrance]);
  const [adjustFrom, setAdjustFrom] = useState<NonNullable<typeof flow.origin>>();
  const [selectedCoordinate, setSelectedCoordinate] = useState<Coordinate | null>(null);
  const personal = usePersonalPoints(gateway.scope.startsWith('vima-geospatial-live:') ? gateway.scope.slice('vima-geospatial-live:'.length) : undefined);
  const catalog = usePublishPoints(personal.points);
  const [pointCategories,setPointCategories]=useState(()=>Object.keys(pointTypes));
  const [reviewOpen,setReviewOpen]=useState(false);
  const [reviewSearch,setReviewSearch]=useState('');
  const [reviewLimit,setReviewLimit]=useState(10);
  const queue = useMemo(() => reviewOpen && catalog.canPublish
    ? reviewQueue(catalog.review, catalog.published, reviewSearch, reviewLimit)
    : {rows:[], count:0}, [reviewOpen,catalog.canPublish,catalog.review,catalog.published,reviewSearch,reviewLimit]);
  const proposing=catalog.shared && !catalog.canPublish;
  const proposalId=useRef<string|undefined>(undefined);
  const [filtersOpen,setFiltersOpen]=useState(false);
  const pointQuery=flow.search.trim();
  const bias=flow.currentLocation?.coordinate ?? flow.origin?.coordinate;
  const visiblePoints=useMemo(()=>searchPoints(catalog.points,pointQuery,bias)
    .filter(p=>pointQuery || pointCategories.includes(p.category)).slice(0,pointQuery?20:3),
    [catalog.points,pointQuery,bias,pointCategories]);
  const [chooseCategory,setChooseCategory] = useState(false);
  const [building,setBuilding]=useState<Coordinate>();
  const [entrance,setEntrance]=useState<Coordinate>();
  const [selection,setDetail]=useState<Place>();
  const [quick,setQuick]=useState<{coordinate:Coordinate;x:number;y:number}>();
  const holding = useRef(false);
  const [lifted,setLifted] = useState(false);
  const dragRevision = useRef(0);
  const closeQuick=useCallback(()=>{
    dragRevision.current++;
    holding.current=false;
    setLifted(false);
    setQuick(undefined);
  },[]);
  function moveQuickPin(x:number, y:number, release:boolean) {
    const map = nativeMap.current;
    const revision = ++dragRevision.current;
    if (!map || !Number.isFinite(x) || !Number.isFinite(y)) {
      if (release) setLifted(false);
      return;
    }
    void map.unproject([x,y]).then(position => {
      if (revision !== dragRevision.current) return;
      const coordinate = normalizeCoordinate(position);
      setQuick(current => current && {coordinate, x, y});
      if (release) setLifted(false);
    }).catch(() => {
      if (release && revision === dragRevision.current) closeQuick();
    });
  }
  const point=selection && catalog.points.find(p=>p.id===selection.id);
  const detail=selection?.id.startsWith('personal-') ? point : selection;
  const published=point && catalog.published.find(p=>p.id===point.id);
  const manageable=point && (published ? catalog.canPublish : personal.points?.some(p=>p.id===point.id));
  const [editing,setEditing]=useState<CatalogPoint>();
  const [placingEntrance,setPlacingEntrance]=useState(false);
  const resetPoint=()=>{proposalId.current=undefined;setBuilding(undefined);setEntrance(undefined);setChooseCategory(false);setEditing(undefined);setPlacingEntrance(false);setPointError('');};
  const [privatePoint,setPrivatePoint] = useState(false);
  const [category,setCategory] = useState<keyof typeof pointTypes>('fuel');
  const [savingPoint,setSavingPoint] = useState(false);
  const [pointError,setPointError] = useState('');
  const [contributionName, setContributionName] = useState('');
  const [contributionReference, setContributionReference] = useState('');
  const [contributedPlace, setContributedPlace] = useState<Place | null>(null);
  const [homePanel, setHomePanel] = useState<'home' | 'favorites' | 'recents'>('home');
  const [pulseVisible, setPulseVisible] = useState(true);
  const [reviewedDraft, setReviewedDraft] = useState<string>();
  const [contentMeasure, setContentMeasure] = useState<{ key: string; height: number }>();
  const [headerMeasure, setHeaderMeasure] = useState<{ key: string; height: number }>();
  const [viewportMeasure, setViewportMeasure] = useState<{ key: string; height: number }>();
  const pulseHeight = useRef(0);
  const scrollOffset = useRef(0);
  const scroll = useRef<ScrollView>(null);
  const input = useRef<TextInput>(null);
  const dismissKeyboard = useCallback(() => { input.current?.blur(); Keyboard.dismiss(); }, []);
  const matching = isMatching(flow.phase);
  const assignment = (flow.phase === 'assigned' || flow.phase === 'completed') ? flow.trip?.assignment : undefined;
  const tripSample = flow.trip?.requestState === 'IN_PROGRESS' && flow.connection === 'online' ? assignment?.sample : undefined;
  const approaching = useApproach(flow.trip?.quote.route, tripSample?.coordinate, tripSample?.capturedAt, flow.trip?.quote.destination.coordinate);
  const modelImage = assignment && vehicleIllustration(assignment.vehicle);
  const vehicleImage = boundaries.vehicleImage ?? modelImage;
  const homeNormal = flow.phase === 'home' && flow.field === null && flow.destination === null;
  useFocusEffect(useCallback(() => {
    if (!onOpenSavedPlacesHandled || !flow.activeReady) return;
    if (homeNormal) setHomePanel('favorites');
    onOpenSavedPlacesHandled();
  }, [flow.activeReady, homeNormal, onOpenSavedPlacesHandled]));
  const navVisible = homeNormal;
  const navHeight = navVisible ? bottomNavigationHeight(bottomInset) : 0;
  const routingOnMap = !!gateway.routeComparison;
  const draftKey = routingOnMap ? JSON.stringify([flow.origin?.coordinate, flow.destination?.coordinate, flow.draftRevision]) : `${flow.origin?.id ?? ''}:${flow.destination?.id ?? ''}:${flow.quote?.pricing ? flow.quoteGroupId ?? flow.quote.id : ''}`;
  const reviewing = (flow.phase === 'confirm' && reviewedDraft !== draftKey) || (flow.phase === 'home' && !!flow.destination);
  const scene = flow.field ? 'search' : reviewing ? 'reviewing' : flow.phase === 'home' ? 'home'
    : flow.phase === 'confirm' || flow.phase === 'requesting' ? flow.phase : matching ? 'matching' : flow.phase;
  const compactConfirmation = routingOnMap && !reviewing && !flow.field && (flow.phase === 'confirm' || flow.phase === 'requesting');
  const reviewLocationsOnly = routingOnMap && reviewing && !flow.field;
  const pinOnlyViewport = reviewLocationsOnly || compactConfirmation && !flow.quote;
  const mapRouteSelection = compactConfirmation && flow.phase === 'confirm' && flow.quote?.pricing?.status === 'priced'
    ? { options: flow.routeChoices, selected: flow.quote.id, disabled: !flow.canChooseRoute, choose: flow.chooseRoute } : undefined;
  const compareRoutes = !!mapRouteSelection && mapRouteSelection.options.length > 1;
  const routeCardsKey = `${mapWidth}:${mapRouteSelection?.options.map(option => option.id).join(',')}`;
  const routeCardsHeight = measuredRouteCards?.key === routeCardsKey ? measuredRouteCards.height : 0;
  const reportRouteCardsHeight = useCallback((height: number) => {
    setMeasuredRouteCards(previous => previous?.key === routeCardsKey && previous.height === height
      ? previous : { key: routeCardsKey, height });
  }, [routeCardsKey]);
  const confirmationPillVisible = flow.phase === 'confirm' && !reviewing && flow.field === null;
  const topChromeOcclusion = topFrameShift + Math.max(chromeBottom,
    confirmationPillVisible ? confirmationPillTop + confirmationPillHeight : 0) + 12;
  const topOcclusion = topChromeOcclusion + (compareRoutes ? routeCardsHeight + 8 : 0);
  const sheetFrameHeight = Math.max(0, height - topFrameShift);
  const homeFloatingSearch = homeNormal && homePanel === 'home' && !reviewing;
  const destinationSearchFloating = flow.field === 'destination' && searchAction === 'results';
  const detachedPanel = homeFloatingSearch || destinationSearchFloating;
  const searchCycle = useSearchCycle(focused && (homeFloatingSearch || matching && pulseVisible));
  const [homeExpanded, setHomeExpanded] = useState(false);
  const homeRecentLimit = homeExpanded ? 4 : 1;
  const homeRestHeight = Math.max(sheetFrameHeight * t.components.bottomSheetSnapPointsPercent[0]! / 100,
    Math.min(204, sheetFrameHeight * 0.58));
  const homeOpenHeight = Math.max(homeRestHeight,
    Math.min(sheetFrameHeight * 0.72, 252 + 60 * Math.min(4, flow.recents.length)));
  const settleHome = useCallback((offset: number) => {
    setHomeExpanded(offset < sheetFrameHeight - (homeRestHeight + homeOpenHeight) / 2);
  }, [homeOpenHeight, homeRestHeight, sheetFrameHeight]);
  const adjusting = searchAction === 'map' && flow.field === 'origin' ? adjustFrom : undefined;
  const outside = !!(adjusting && selectedCoordinate && !withinPickupArea(adjusting.coordinate, selectedCoordinate));
  const pickingMap = !!flow.field && (searchAction === 'map' || searchAction === 'contribute-map');
  const snap: SheetSnap = pickingMap ? 0 : flow.field ? 2 : 1;
  // A measurement generation is not React identity: the visible header and viewport stay mounted.
  const measureKey = JSON.stringify(flow.field ? ['search', flow.field, searchAction] :
    [flow.phase, homePanel, reviewing, flow.quote?.id, flow.origin?.id, flow.destination?.id, flow.quote?.route.geometry]);
  const viewportKey = `${measureKey}:${sheetFrameHeight}`;
  // The last native footprint remains useful while the new generation is settling.
  const visibleSheetHeight = visibleSheetMeasure?.height;
  const currentViewportKey = useRef(viewportKey);
  useLayoutEffect(() => { currentViewportKey.current = viewportKey; }, [viewportKey]);
  const reportVisibleSheetHeight = useCallback((value: number) => {
    if (currentViewportKey.current === viewportKey) setVisibleSheetMeasure({ key: viewportKey, height: value });
  }, [viewportKey]);
  const currentMeasureKey = useRef(measureKey);
  useLayoutEffect(() => { currentMeasureKey.current = measureKey; }, [measureKey]);
  const headerNode = useRef<View>(null);
  const contentNode = useRef<View>(null);
  const viewportNode = useRef<View>(null);
  // Native onLayout need not fire when a new generation has exactly the same dimensions.
  // Re-read the stable nodes after layout; late callbacks cannot validate an older generation.
  useLayoutEffect(() => {
    let active = true;
    if (typeof requestAnimationFrame !== 'function') return () => { active = false; };
    const frame = requestAnimationFrame(() => {
      const read = (node: View | null, accept: (value: { key: string; height: number }) => void) => {
        node?.measure((_x, _y, _width, measuredHeight) => {
          if (active && currentMeasureKey.current === measureKey && Number.isFinite(measuredHeight) && measuredHeight > 0) {
            accept({ key: measureKey, height: measuredHeight });
          }
        });
      };
      read(headerNode.current, setHeaderMeasure);
      read(contentNode.current, setContentMeasure);
      read(viewportNode.current, setViewportMeasure);
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [measureKey, sheetFrameHeight]);
  // Previous physical heights keep the sheet continuous while the new generation is measured.
  const headerHeight = headerMeasure?.height ?? 0;
  const naturalHeight = contentMeasure && headerMeasure ? contentMeasure.height + headerHeight : 0;
  const baseInteraction = useMemo(() => {
    if (sheetFrameHeight <= 0) return undefined;
    if (homeFloatingSearch) {
      const closed = sheetFrameHeight - homeRestHeight;
      const expanded = sheetFrameHeight - homeOpenHeight;
      const positions = createRideSheetInteraction(sheetFrameHeight, homeExpanded ? expanded : closed, [closed, expanded]);
      return { ...positions, minOffset: expanded, maxOffset: closed, activeOffsetY: [-8, 8] as [number, number] };
    }
    const base = rideSheetGeometry(sheetFrameHeight, snap);
    if (compactConfirmation) {
      const minimum = sheetFrameHeight - base.maxOffset;
      const maximum = sheetFrameHeight * 0.40;
      const measured = contentMeasure?.key === measureKey && headerMeasure?.key === measureKey;
      const visibleHeight = Math.max(minimum, Math.min(maximum, measured ? naturalHeight : minimum));
      const targetOffset = sheetFrameHeight - visibleHeight;
      return createRideSheetInteraction(sheetFrameHeight, targetOffset, [targetOffset]);
    }
    if (destinationSearchFloating && naturalHeight && contentMeasure?.key === measureKey && headerMeasure?.key === measureKey) {
      const offset = Math.max(base.targetOffset, sheetFrameHeight - naturalHeight - 12);
      return createRideSheetInteraction(sheetFrameHeight, offset, [offset]);
    }
    if (flow.field || !naturalHeight) return createRideSheetInteraction(sheetFrameHeight, base.targetOffset, [base.targetOffset]);
    // Content determines the single valid rest position while preserving the current drag range.
    const maximum = flow.phase === 'home' && !reviewing ? sheetFrameHeight * 0.60 : sheetFrameHeight * t.components.bottomSheetSnapPointsPercent[2]! / 100;
    const visibleHeight = Math.min(maximum, Math.max(sheetFrameHeight * t.components.bottomSheetSnapPointsPercent[0]! / 100, naturalHeight));
    const targetOffset = sheetFrameHeight - visibleHeight;
    return createRideSheetInteraction(sheetFrameHeight, targetOffset, [targetOffset]);
  }, [sheetFrameHeight, snap, flow.field, flow.phase, reviewing, naturalHeight, homeFloatingSearch, destinationSearchFloating,
    homeExpanded, homeRestHeight, homeOpenHeight,
    compactConfirmation, contentMeasure?.key, headerMeasure?.key, measureKey]);
  const panel = useJourneyPanel(baseInteraction,
    flow.trip?.requestState === 'IN_PROGRESS' && assignment && !flow.error && !flow.pending &&
    flow.connection === 'online' && !flow.field ? flow.trip.id : undefined, bottomInset);
  const { interaction } = panel;
  const measuredForCurrentGeneration = headerMeasure?.key === measureKey && contentMeasure?.key === measureKey &&
    viewportMeasure?.key === measureKey;
  const actualSheetHeight = measuredForCurrentGeneration ? viewportMeasure.height + headerHeight : undefined;
  const settledSheetHeight = measuredForCurrentGeneration && naturalHeight && interaction && actualSheetHeight !== undefined &&
    Math.abs(actualSheetHeight - (sheetFrameHeight - interaction.targetOffset)) < 1 ? actualSheetHeight : undefined;
  // Layout can reach its final size before the sheet's translate finishes.
  // Route commands wait for the real visible footprint to reach that size. An
  // identical next-phase height needs no new native callback (or camera command).
  // Keep camera updates independent of the Home drag and of route-label placement.
  const routeSheetSettled = settledSheetHeight !== undefined && visibleSheetHeight !== undefined &&
    Math.abs(visibleSheetHeight - settledSheetHeight) < 1;
  // The two pins can fit while the sheet moves once the current header and content have measured.
  const plannedPinSheetHeight = pinOnlyViewport && interaction && headerMeasure?.key === measureKey &&
    contentMeasure?.key === measureKey ? sheetFrameHeight - interaction.targetOffset : undefined;
  const fitSheetHeight = routeSheetSettled ? settledSheetHeight : plannedPinSheetHeight;
  const routeViewportActive = !flow.field && (reviewing || flow.phase === 'confirm' || flow.phase === 'requesting' || matching);
  const routeCanRecenter = useMemo(() => routeViewportActive && (pinOnlyViewport
    ? !!locationFitCandidate(flow.origin, flow.destination)
    : !reviewing && !!routeFitCandidate(flow.quote, flow.origin, flow.destination)),
    [routeViewportActive, pinOnlyViewport, reviewing, flow.quote, flow.origin, flow.destination]);
  const routeFit = usePassengerRouteFit({ quote: flow.quote, origin: flow.origin, destination: flow.destination,
    comparison: compareRoutes ? flow.routeChoices : undefined, locationsOnly: pinOnlyViewport,
    reviewing, confirming: (flow.phase === 'confirm' || flow.phase === 'requesting') && !reviewing,
    matching, phase: flow.phase, searchActive: flow.field !== null, userControlled: mapUserControlled,
    recenterRequest: routeRecenterRequest, viewport: { width: Math.max(0, mapWidth - 2 * passengerMapInset), height, topOcclusion },
    ready: fitSheetHeight !== undefined && (!compareRoutes || routeCardsHeight > 0) &&
      mapReady && !mapFailed && focused && mapWidth > 0 && mapLayoutNavHeight === navHeight &&
      height - fitSheetHeight > topOcclusion,
    measuredSheetHeight: fitSheetHeight, confirmationRequest: routeFitRequestId });
  // The sheet reports its actual visible footprint, including Home's in-panel search.
  // Before that measurement arrives, the interaction yields the same top edge.
  const usefulHeight = visibleSheetHeight === undefined
    ? Math.max(0, height - (interaction ? (interaction.height ?? sheetFrameHeight) - interaction.targetOffset : 0))
    : Math.max(0, height - visibleSheetHeight);
  const pinY = (topOcclusion + usefulHeight) / 2;
  const pinRevision = useRef(0);
  const moving = useRef(false);
  const [pinFailed, setPinFailed] = useState(false);
  const fixedPin = pickingMap && (searchAction === 'map' || privatePoint);
  const capturePin = useCallback(() => {
    const rev = ++pinRevision.current;
    if (!fixedPin || moving.current || !mapReady || mapFailed || !nativeMap.current ||
        mapWidth <= 2 * passengerMapInset || usefulHeight <= topOcclusion) return;
    setPinFailed(false);
    void nativeMap.current.unproject([mapWidth / 2 - passengerMapInset, pinY]).then(point => {
      if (rev === pinRevision.current && !moving.current) setSelectedCoordinate(normalizeCoordinate(point));
    }).catch(() => { if (rev === pinRevision.current) setPinFailed(true); });
  }, [mapFailed, mapReady, mapWidth, pinY, fixedPin, topOcclusion, usefulHeight]);
  useLayoutEffect(() => {
    if (!fixedPin) return;
    const invalidate = () => { pinRevision.current++; };
    const frame = setTimeout(capturePin, 0);
    return () => { clearTimeout(frame); invalidate(); };
  }, [capturePin, fixedPin]);
  const refreshGps = useRef(() => {});
  useLayoutEffect(() => {
    refreshGps.current = () => {
      if (!flow.locationLoading && (!flow.locationAvailable || Date.now() - flow.locationUpdatedAt > 30000)) void flow.refreshLocation();
    };
  });
  // Refresh before comparing routes, never on a loop while the passenger chooses.
  const reviewedGps = useRef<string | null>(null);
  useEffect(() => {
    if (!focused || !reviewing || flow.originStatus !== 'automatic' || flow.field || flow.pending ||
      gateway.source !== 'server' || reviewedGps.current === flow.draftRevision) return;
    reviewedGps.current = flow.draftRevision;
    if (!flow.locationLoading && Date.now() - flow.locationUpdatedAt > 15000) void flow.refreshLocation();
  }, [focused, reviewing, flow, gateway.source]);
  const busy = matching || !!assignment || flow.pending;
  const quickEnabled = homeFloatingSearch && focused && mapReady && !mapFailed && !busy && !selection && !filtersOpen;
  if (!quickEnabled && quick) {
    setQuick(undefined);
    setLifted(false);
  }
  useEffect(() => { if (!quickEnabled) { holding.current=false; dragRevision.current++; } }, [quickEnabled]);
  useEffect(() => {
    if (!flow.activeReady || !focused || busy || pickingMap || gateway.source !== 'server') return;
    refreshGps.current();
    const sub = AppState?.addEventListener?.('change', state => { if (state === 'active') refreshGps.current(); });
    return () => sub?.remove();
  }, [flow.activeReady, focused, busy, pickingMap, gateway.source]);
  useEffect(()=>{
    if(!flow.activeReady || !focused || busy || pickingMap || gateway.source!=='server' || flow.locationIssue === 'permission' || flow.locationIssue === 'services' || flow.locationAvailable || flow.locationLoading) return;
    const timer=setTimeout(()=>{if(AppState.currentState==='active') refreshGps.current();},10000);
    return ()=>clearTimeout(timer);
  },[flow.activeReady,focused,busy,pickingMap,gateway.source,flow.locationIssue,flow.locationAvailable,flow.locationLoading]);
  const bottomFootprint = Math.max(0, height - usefulHeight);
  const controlsBottomGap = homeFloatingSearch ? 16 : t.spacing.scalePx[2]!;
  const controlsRoom = usefulHeight - topOcclusion - controlsBottomGap;
  const controlsVisible = mapReady && !mapFailed && (!flow.field || pickingMap) && controlsRoom >= mapControlsHeight(1);
  const followTrip = flow.trip?.requestState === 'IN_PROGRESS' && !!assignment;
  useEffect(() => {
    if (!followTrip || !mapUserControlled) return;
    const resume = setTimeout(() => setMapUserControlled(false), 12000);
    return () => clearTimeout(resume);
  }, [followTrip, mapUserControlled]);
  const recenterVisible = controlsVisible && (followTrip || routeCanRecenter || !!flow.currentLocation || homeFloatingSearch || pickingMap) && controlsRoom >= mapControlsHeight(2);
  const showPlaces=(homeFloatingSearch || (!!flow.field && searchAction==='contribute-map')) && controlsRoom>=mapControlsHeight(recenterVisible?3:2);
  const basicControls = (recenterVisible ? 2 : 1)+Number(showPlaces);
  const compassFits = controlsRoom >= mapControlsHeight(basicControls + 1);
  const controlStackHeight = mapControlsHeight(basicControls + Number(compassFits && mapBearing !== 0));
  const controlsRail = controlsVisible ? { left: mapWidth - mapControlsRightInset,
    top: usefulHeight - controlsBottomGap - controlStackHeight, bottom: usefulHeight } : undefined;
  const locationVisibility = useLocationVisibility(nativeMap, flow.currentLocation?.coordinate, mapWidth, usefulHeight,
    mapReady && focused, topFrameShift + chromeBottom);
  const announcedAssignment = useRef<string | undefined>(undefined);
  useEffect(() => {
    scrollOffset.current = 0;
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [measureKey]);
  useEffect(() => {
    if (assignment && announcedAssignment.current !== assignment.id) {
      announcedAssignment.current = assignment.id;
      void semanticHaptics('driverFound');
    }
  }, [assignment]);
  const previousTrip = useRef(flow.trip);
  useEffect(() => {
    const before = previousTrip.current;
    previousTrip.current = flow.trip;
    if (!focused || !before || before.id !== flow.trip?.id) return;
    if (flow.trip.requestState === 'ARRIVED_PICKUP' && before.requestState === 'ASSIGNED') void semanticHaptics('driverArrived');
    if (flow.trip.phase === 'completed' && before.phase === 'assigned') {
      void semanticHaptics(flow.trip.lifecycle?.paymentOutcome === 'cash_problem' ? 'paymentFailure' : 'tripCompleted');
    }
  }, [flow.trip, focused]);
  const openField = (target: 'origin' | 'destination') => {
    setRouteFitRequestId(undefined);
    setIncident(null); setMapUserControlled(false);
    setSearchAction('results'); setSelectedCoordinate(null); flow.openField(target);
  };
  const addPlace = () => {
    setFiltersOpen(false);
    if (!flow.field) openField('destination');
    dismissKeyboard(); moving.current=false; resetPoint(); setChooseCategory(false); setPrivatePoint(true);
    setSelectedCoordinate(null); setPointError(''); setCategory('other');
    setContributionName(flow.field ? flow.search.trim() : ''); setContributionReference(''); setSearchAction('contribute-map');
  };
  const openSearch = (query = '') => { dismissKeyboard(); openField('destination'); flow.setSearch(query); };
  const sheetTitle = flow.field ? pickingMap ? (placingEntrance && searchAction==='contribute-map' ? 'Acceso vehicular' : 'Elegir en el mapa') : searchAction === 'contribute-form' ? editing?'Editar lugar':'Agregar lugar' :
    searchAction === 'contribute-done' ? '' : flow.field === 'origin' ? '¿Desde dónde?' : '¿A dónde vamos?'
    : assignment ? undefined
      : homePanel === 'favorites' ? 'Favoritos' : homePanel === 'recents' ? 'Destinos recientes' : '';
  const blocked = flow.pending || flow.connection !== 'online';
  const searchField = <View testID="passenger-search-field" style={[styles.searchField,
      { backgroundColor: theme.roles.elevatedSurface, borderColor: theme.roles.border }]}>
    <VimaGlyph name="search" color={theme.roles.positiveStrong} size={22} />
      <TextInput ref={input} autoFocus
        onTouchStart={(event) => event.stopPropagation()} accessibilityLabel={sheetTitle} placeholder={flow.field === 'origin' ? '¿Dónde te recogemos?' : 'Buscar un lugar o dirección'}
        value={flow.search} onChangeText={flow.setSearch} onSubmitEditing={() => { dismissKeyboard(); void flow.submitSearch(); }}
        returnKeyType="search" style={[styles.searchInput, { color: theme.roles.textPrimary }]} placeholderTextColor={theme.roles.textSecondary} />
      {flow.loadingPlaces ? <VimaBusy once color={theme.roles.positiveStrong} /> : null}</View>;
  const addressFields = <View testID="passenger-address-frame" style={styles.addressFrame}>
    {!routingOnMap ? <View testID="passenger-address-halo" pointerEvents="none" style={[styles.addressHalo,
      { backgroundColor: theme.roles.positiveWash, boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 16,
        spreadDistance: 4, color: theme.roles.positive }] }]} /> : null}
    <View testID="passenger-address-panel" style={[styles.addressSurface,
      routingOnMap && surfaces.panel,
      { backgroundColor: theme.roles.elevatedSurface, borderColor: routingOnMap ? theme.roles.border : theme.roles.positive }]}>
      <View style={styles.addressInterior}>
        {reviewing ? <OriginField embedded place={flow.origin} status={flow.originStatus} onPress={() => openField('origin')} />
          : <AddressField embedded rowTestID="passenger-origin-row" label="Origen" place={flow.origin}
            color={theme.roles.positive} onPress={() => openField('origin')} disabled={blocked} />}
        {flow.quote?.stops.map((place) => <Fragment key={place.id}>
          <View testID="passenger-address-divider" style={[styles.addressDivider, { backgroundColor: theme.roles.border }]} />
          <AddressField embedded rowTestID="passenger-stop-row" label={place.name} place={place} color={theme.roles.controlMuted} disabled />
        </Fragment>)}
        <View testID="passenger-address-divider" style={[styles.addressDivider, { backgroundColor: theme.roles.border }]} />
        <AddressField embedded rowTestID="passenger-destination-row" label="Destino" place={flow.destination}
          color={theme.roles.danger} onPress={() => openField('destination')}
          disabled={!reviewing && blocked} />
      </View>
    </View>
  </View>;
  const edit = async () => { dismissKeyboard(); if (await flow.edit()) setReviewedDraft(undefined); };
  const schedule = async () => {
    if (!boundaries.schedule) return;
    dismissKeyboard();
    const draft = await flow.schedule();
    if (draft) { setReviewedDraft(undefined); boundaries.schedule(draft); }
  };
  const openSavedPicker = (target: 'home' | 'work' | 'favorite', replaceId?:string) => {
    dismissKeyboard(); setRouteFitRequestId(undefined); setIncident(null);
    setMapUserControlled(false);
    setSearchAction('results'); setSelectedCoordinate(null); flow.openSavedPicker(target,replaceId);
  };
  const toggleMapLayer = (layer: keyof TrafficLayerPreferences) => {
    const next = { ...mapLayers, [layer]: !mapLayers[layer] };
    if (layer === 'incidents') setIncident(null);
    setMapLayers(next);
    void mapLayerStorage.write(next);
  };
  useLayoutEffect(()=>()=>{centerAttempt.current++;},[focused,flow.phase,flow.field,searchAction,homePanel]);
  const recenterMap = () => {
    if (followTrip) {
      setMapUserControlled(false); setRecenter(undefined); return;
    }
    if (routeCanRecenter) {
      pendingCenter.current = null; setRecentering(false); setCentered(false); setRecenter(undefined);
      setMapUserControlled(false); setRouteRecenterRequest(value => (value ?? 0) + 1);
      return;
    }
    if (!flow.currentLocation || Date.now() - flow.locationUpdatedAt > 30000) {
      setMapUserControlled(false);
      const attempt=++centerAttempt.current;
      void flow.refreshLocation().then(result=>{
        if(attempt!==centerAttempt.current || result.isError || !result.data) return;
        const coordinate=result.data.coordinate;
        pendingCenter.current=coordinate;
        setRecentering(true);setCentered(false);
        setRecenter(previous=>({coordinate,sequence:(previous?.sequence??0)+1,zoom:locationRecenterZoom}));
      });
      return;
    }
    pendingCenter.current = flow.currentLocation.coordinate; setRecentering(true); setCentered(false);
    setRecenter((previous) => ({ coordinate: flow.currentLocation!.coordinate, sequence: (previous?.sequence ?? 0) + 1,
      zoom: locationRecenterZoom }));
  };
  const choosePlace = (place: Place | PlaceSuggestion, target?: 'origin' | 'destination') => {
    setRouteFitRequestId(undefined);
    void semanticHaptics('buttonChip');
    if (!flow.field && homePanel !== 'home') setHomePanel('home');
    dismissKeyboard(); setMapUserControlled(false);
    setSearchAction('results'); void flow.choosePlace(place, target);
  };
  const confirmMapSelection = () => {
    if (!selectedCoordinate) return;
    dismissKeyboard();
    setMapUserControlled(false);
    void flow.chooseMapCoordinate(selectedCoordinate, flow.field ?? 'destination', adjusting);
  };
  const editPoint=(item:CatalogPoint)=>{
    setDetail(undefined);
    if(!flow.field) openField('destination');
    resetPoint();setEditing(item);setBuilding(item.coordinate);setEntrance(item.entrance?.coordinate);
    setContributionName(item.name);setCategory(item.category);setContributionReference(item.address === pointTypes[item.category] ? '' : item.address);
    setPrivatePoint(true);setSearchAction('contribute-form');
  };
  const deletePoint=(item:CatalogPoint, shared:boolean)=>{
    Alert.alert('¿Eliminar '+item.name+'?', shared?'Dejará de aparecer para todos en Vima.':'Se eliminará de este teléfono.',[
      {text:'Cancelar',style:'cancel'},
      {text:'Eliminar',style:'destructive',onPress:async()=>{
        setSavingPoint(true);
        try {
          if(shared) await catalog.change(item);
          if(personal.points?.some(p=>p.id===item.id)) await personal.remove(item.id);
          setDetail(undefined);
        } catch {Alert.alert('No se pudo eliminar','Actualiza el catálogo y vuelve a intentarlo.');}
        finally {setSavingPoint(false);}
      }}
    ]);
  };
  const adjustPoint=(access:boolean)=>{
    if(!building) return;
    dismissKeyboard();moving.current=false;
    setRecenter(prev=>({coordinate:access?entrance??building:building,sequence:(prev?.sequence??0)+1,zoom:18}));
    setSelectedCoordinate(null);setPlacingEntrance(access);setSearchAction('contribute-map');
  };
  const submitContribution = async () => {
    if ((!privatePoint && !selectedCoordinate) || !contributionName.trim()) return;
    if (privatePoint) {
      if (savingPoint || !building) return;
      setSavingPoint(true);
      try {
        const access=entrance ? (editing?.entrance?.coordinate===entrance ? editing.entrance : {coordinate:entrance,street:accessLabel}) : undefined;
        if(proposing && !proposalId.current) proposalId.current='personal-'+Date.now();
        const saved = proposing
          ? await catalog.moderate('propose',parsePoint({id:proposalId.current,name:contributionName,category,coordinate:building,
            address:contributionReference.trim()||pointTypes[category],entrance:access}))
          : editing && catalog.canPublish
          ? await catalog.change(editing,parsePoint({id:editing.id,name:contributionName,category,coordinate:building,
            address:contributionReference.trim()||pointTypes[category],entrance:access}))
          : await personal.save(contributionName,category,building,contributionReference,access,editing?.id);
        if (!saved) throw new Error();
        if(editing && catalog.canPublish && personal.points?.some(p=>p.id===editing.id)) await personal.remove(editing.id).catch(()=>{});
        setContributedPlace(stopForPoint(saved)); setSearchAction('contribute-done');
      } catch { setPointError(proposing?'No se pudo enviar. Revisa tu conexión y si el lugar ya existe.':editing?'No se pudo actualizar. Reabre el lugar y revisa si cambió.':'No se pudo guardar. Intenta de nuevo.'); }
      finally { setSavingPoint(false); }
      return;
    }
    const place = await flow.contributePlace({ name: contributionName.trim(), coordinate: selectedCoordinate!,
      ...(contributionReference.trim() ? { reference: contributionReference.trim() } : {}) });
    if (place) { setContributedPlace(place); setSearchAction('contribute-done'); }
  };
  const header = <View ref={headerNode} testID="passenger-sheet-header" onTouchStart={dismissKeyboard}
    onLayout={(event) => { if (currentMeasureKey.current === measureKey) setHeaderMeasure({ key: measureKey, height: event.nativeEvent.layout.height }); }}>
    <View testID="passenger-panel-header" style={[styles.sheetHeader, detachedPanel && styles.detachedPanelHeader, homeFloatingSearch && styles.homeHeader]}>
      {destinationSearchFloating ? <View testID="passenger-panel-background" pointerEvents="none"
        style={[styles.detachedPanelBackground,
          { height: headerHeight, backgroundColor: theme.roles.passengerPanel }]} /> : null}
      {homeFloatingSearch ? <View testID="passenger-saved-place-buttons" style={styles.quickRow}>
        <QuickPlace label="Casa" onLongPress={()=>setHomePanel('favorites')} icon="home"
          onPress={() => flow.savedSlots.home ? choosePlace(flow.savedSlots.home, 'destination') : openSavedPicker('home')} />
        <QuickPlace label="Trabajo" onLongPress={()=>setHomePanel('favorites')} icon="work" raised
          onPress={() => flow.savedSlots.work ? choosePlace(flow.savedSlots.work, 'destination') : openSavedPicker('work')} />
        <QuickPlace label="Favoritos" icon="star" onPress={() => setHomePanel('favorites')} />
      </View> : null}
      {homeFloatingSearch ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: homeExpanded }}
        accessibilityLabel={homeExpanded ? 'Contraer destinos' : 'Expandir destinos'}
        onPress={() => setHomeExpanded(open => !open)} hitSlop={{ top: 8, bottom: 8 }} style={styles.grab}>
        <View style={[styles.handle, { backgroundColor: theme.roles.handle }]} />
      </Pressable> : panel.enabled ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: !panel.folded }}
        accessibilityLabel={panel.folded ? 'Mostrar viaje' : 'Ocultar viaje'} onPress={panel.toggle}
        style={{ width: '100%', alignItems: 'center', justifyContent: 'center', height: panel.folded ? 32 : 28 }} hitSlop={10}>
        <View style={[styles.handle, { backgroundColor: theme.roles.handle }]} />
      </Pressable> : <View style={[styles.handle, { backgroundColor: theme.roles.handle }]} />}
      {homeFloatingSearch ? <Animated.View testID="passenger-home-search-frame"
        style={[styles.homeSearchFrame, homeSearchPress.style]}>
        <SearchInputGlow cycle={searchCycle} /><Pressable testID="passenger-home-search"
        onPressIn={homeSearchPress.onPressIn} onPressOut={homeSearchPress.onPressOut}
        onPress={() => openSearch()} accessibilityRole="button" accessibilityLabel="¿A dónde vamos?"
        style={({ pressed }) => [styles.homeSearch, { backgroundColor: theme.roles.elevatedSurface },
          pressed && styles.pressedElevation]}>
        <View testID="passenger-home-search-icon-frame" style={styles.homeSearchIconFrame}>
          <VimaGlyph name="search" color={theme.roles.positiveStrong} size={24} />
        </View>
        <VimaText variant="bodyRegular" adjustsFontSizeToFit minimumFontScale={0.8} numberOfLines={1}
          style={[styles.fill, { color: theme.roles.textSecondary, textAlign:'center' }]}>¿A dónde vamos?</VimaText>
        <View style={[styles.homeSearchIconFrame,{borderRadius:12,backgroundColor:theme.roles.positiveWash}]}>
          <VimaGlyph name="forward" color={theme.roles.positiveStrong} size={18}/>
        </View>
      </Pressable></Animated.View> : null}
      {destinationSearchFloating ? searchField : null}
      {destinationSearchFloating ? null
        : sheetTitle ? <VimaText variant={flow.phase === 'home' || assignment ? 'h3' : 'bodyMedium'} style={[styles.center,
          !!assignment && { color: theme.roles.positiveStrong }]}
        accessibilityRole="header">{sheetTitle}</VimaText> : null}
    </View>
  </View>;
  const goHome = () => {
    setHomeExpanded(false); setRouteFitRequestId(undefined); dismissKeyboard(); setIncident(null); setLayersOpen(false);
    setSearchAction('results'); setSelectedCoordinate(null);
    if (!flow.returnHome()) return;
    setHomePanel('home'); setReviewedDraft(undefined);
    setMapUserControlled(false);
  };
  const goBack = () => {
    if (quick) { closeQuick(); return; }
    setRouteFitRequestId(undefined);
    dismissKeyboard();
    if (incident) { setIncident(null); return; }
    if (layersOpen) { setLayersOpen(false); return; }
    if (flow.field) { setSearchAction('results'); setSelectedCoordinate(null); flow.closeField(); return; }
    if (homePanel !== 'home') { setHomePanel('home'); return; }
    if (homeFloatingSearch && homeExpanded) { setHomeExpanded(false); return; }
    if (!flow.returnHome()) return;
    setReviewedDraft(undefined); setMapUserControlled(false);
  };
  // Scope Android back to the focused shell; active rides keep explicit cancellation.
  const backAction = useRef(goBack);
  useEffect(() => { backAction.current = goBack; });
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { backAction.current(); return true; });
    return () => subscription.remove();
  }, []));
  const quotePrice = flow.quote?.pricing?.status === 'priced' ? { amount: flow.quote.pricing.quote.price.totalMinor / 100, currency: 'MXN' } : flow.quote?.price;
  const money = (amount: number, currency: string) => new Intl.NumberFormat('es-MX', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
  let newSearchItems = 0;
  const searchEntries = flow.field && flow.search.trim() ? flow.places.map((place) => {
    const identity = place.canonicalId ?? place.id;
    const fresh = !searchEntrance.has(flow.field!, place);
    const entranceIndex = fresh ? newSearchItems++ : undefined;
    return { place, identity, entranceIndex };
  }) : [];
  const visibleError = flow.error ? passengerErrorMessage(flow.error) : undefined;
  const content = <PassengerScenePresence scene={scene} style={styles.fill}
    pointerEvents={detachedPanel ? 'box-none' : undefined}>
    <Animated.View ref={viewportNode} testID="passenger-sheet-viewport"
    pointerEvents={detachedPanel ? 'box-none' : undefined}
    style={[styles.fill, detachedPanel && styles.detachedPanelContent, homeFloatingSearch ? styles.homeViewport : styles.rideViewport]}
    onLayout={(event) => { if (currentMeasureKey.current === measureKey) setViewportMeasure({ key: measureKey, height: event.nativeEvent.layout.height }); }}>
    {flow.connection !== 'online' ? <ElementEntrance timing={motionTimings.state}>
      <StatusNotice>Sin conexión · Intentando reconectar</StatusNotice></ElementEntrance> : null}
    {flow.phase === 'home' && (flow.trip?.phase === 'cancelled' || flow.trip?.phase === 'expired') ?
      <StatusNotice>{flow.trip.phase === 'cancelled' ? 'Viaje cancelado. Puedes preparar otro viaje.' : 'No encontramos un conductor. Puedes intentarlo de nuevo.'}</StatusNotice> : null}
    {flow.quoteExpired ? <ElementEntrance timing={motionTimings.state}>
      <StatusNotice>La cotización venció. Revisa y confirma la nueva cotización.</StatusNotice></ElementEntrance> : null}
    {visibleError ? <ElementEntrance timing={motionTimings.success}><Animated.View style={errorPress.style}><Pressable
      onPressIn={errorPress.onPressIn} onPressOut={errorPress.onPressOut}
      onPress={flow.retry} accessibilityRole="button" accessibilityLabel={visibleError}>
      <StatusNotice retry>{visibleError}</StatusNotice>
    </Pressable></Animated.View></ElementEntrance> : null}
    <ScrollView ref={scroll} style={styles.fill} nestedScrollEnabled
      keyboardShouldPersistTaps="always" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
      onTouchStart={() => { dismissKeyboard(); setIncident(null); }} onScrollBeginDrag={dismissKeyboard}
      onScroll={(event) => { scrollOffset.current = event.nativeEvent.contentOffset.y; setPulseVisible(scrollOffset.current < pulseHeight.current); }}>
      <View ref={contentNode} testID="passenger-sheet-content" style={[styles.content, homeFloatingSearch && styles.homeContent, compactConfirmation && styles.routeConfirmationContent,
        !homeFloatingSearch && { paddingBottom: Math.max(4, base - 10) + (navVisible ? 0 : bottomInset) }]}
        onLayout={(event) => { if (currentMeasureKey.current === measureKey) setContentMeasure({ key: measureKey, height: event.nativeEvent.layout.height }); }}>
      {flow.field && pickingMap ? <>
        <VimaText variant="bodySmall" style={styles.center}>{!fixedPin ? 'Toca el mapa para elegir la ubicación' : pinFailed || mapFailed ? 'No se pudo leer el mapa. Mueve el mapa o vuelve a buscar.' : !selectedCoordinate ? 'Suelta el mapa y espera a que se fije el pin' : adjusting && selectedCoordinate ? (outside ? 'Fuera del área · ' : 'Recogida · ') + Math.ceil(pickupDistanceMeters(adjusting.coordinate, selectedCoordinate) - 1e-7) + ' de ' + pickupAdjustmentMaxMeters + ' m' : searchAction==='contribute-map' && placingEntrance ? 'Coloca el pin en la calle donde puede detenerse el vehículo' : searchAction==='map' ? (flow.field==='origin' ? 'Mueve el mapa hasta el punto de recogida' : 'Mueve el mapa hasta tu destino') : 'Mueve el mapa para colocar el pin'}</VimaText>
        <VimaButton label={searchAction === 'map' ? flow.pending ? 'Buscando dirección…' : 'Confirmar ubicación' : 'Continuar'}
          disabled={outside || !selectedCoordinate || flow.pending || mapFailed || !mapReady} onPress={() => { if (searchAction === 'map') confirmMapSelection();
            else {
              if(privatePoint && selectedCoordinate) {
                if(placingEntrance) setEntrance(selectedCoordinate); else setBuilding(selectedCoordinate);
              }
              setPlacingEntrance(false);setSearchAction('contribute-form');
            } }} />
        <TextAction label="Cancelar" onPress={() => { setSearchAction(privatePoint && building ? 'contribute-form' : 'results'); setPlacingEntrance(false); setSelectedCoordinate(null); }} />
      </> : flow.field && searchAction === 'contribute-form' ? <>
        {privatePoint ? <>
          <VimaText variant="bodyMedium" style={styles.center}>Tipo de lugar</VimaText>
          <VimaButton secondary compact label={pointTypes[category] + (chooseCategory ? '  ▴' : '  ▾')} onPress={()=>{dismissKeyboard();setChooseCategory(v=>!v);}} />
          {chooseCategory ?
          <View style={{gap:12}}>
            {Object.entries(pointGroups).map(([group,keys])=><View key={group} style={{gap:6}}>
              <VimaText variant="bodyMedium" accessibilityRole="header">{group}</VimaText>
              <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:8}}>
                {keys.map(key=><Pressable key={key} accessibilityRole="radio" accessibilityLabel={pointTypes[key]}
                  accessibilityState={{checked:category===key}} onPress={()=>{setCategory(key);setChooseCategory(false);}}
                  style={{width:'49%',minHeight:52,padding:8,borderRadius:14,flexDirection:'row',gap:6,alignItems:'center',
                    borderWidth:1,borderColor:category===key?theme.roles.positiveStrong:theme.roles.border,
                    backgroundColor:category===key?theme.roles.positiveWash:theme.roles.elevatedSurface}}>
                  <Image source={landmarkArtwork(key)} accessible={false} style={{width:24,height:24}}/>
                  <VimaText variant="bodySmall" style={styles.fill}>{pointTypes[key]}</VimaText>
                </Pressable>)}
              </View>
            </View>)}
          </View> : null}
        </> : null}
        <VimaText variant="bodySmall">Nombre del lugar *</VimaText>
        <TextInput placeholder="Ej. Café del Centro" placeholderTextColor={theme.roles.textSecondary} accessibilityLabel="Nombre del lugar" value={contributionName} onChangeText={setContributionName}
          style={[styles.contributionInput, presentation.field, { color: theme.roles.textPrimary }]} maxLength={120} />
        <VimaText variant="bodySmall">Referencia o características (opcional)</VimaText>
        <TextInput placeholder="Calle, entrada u horario" placeholderTextColor={theme.roles.textSecondary} accessibilityLabel="Referencia" value={contributionReference} onChangeText={setContributionReference}
          style={[styles.contributionInput, presentation.field, { color: theme.roles.textPrimary }]} maxLength={240} />
        {privatePoint && <>
          <VimaText variant="bodyMedium" style={styles.center}>Ubicación y acceso</VimaText>
          <VimaButton secondary compact label="Ajustar pin del lugar" onPress={()=>adjustPoint(false)} />
          <VimaButton secondary compact label={entrance?'Ajustar acceso vehicular':'Marcar acceso vehicular'} onPress={()=>adjustPoint(true)} />
          <VimaText variant="caption" style={styles.center}>{entrance?'La ruta llegará al acceso. El icono seguirá sobre el lugar.':'Sin acceso marcado, la ruta llegará al pin del lugar.'}</VimaText>
          {entrance && <TextAction label="Quitar acceso" onPress={()=>setEntrance(undefined)} />}
        </>}
        <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>{privatePoint ? pointError || (catalog.waiting ? 'Verificando permisos…' : proposing ? 'Aparecerá en el mapa cuando lo apruebe el administrador. Incluye solo información pública.' : catalog.canPublish ? 'Se publicará para todos en Vima. Incluye solo información pública.' : 'Visible en tu mapa en este teléfono.') : 'Este lugar quedará pendiente de validación pública.'}</VimaText>
        <VimaButton label={privatePoint && proposing ? "Enviar a revisión" : privatePoint && catalog.canPublish ? "Guardar y publicar" : "Guardar"} disabled={(privatePoint && catalog.waiting) || savingPoint || !contributionName.trim() || flow.pending}
          onPress={() => { void submitContribution(); }} />
      </> : flow.field && searchAction === 'contribute-done' ? <>
        <View style={[styles.successIcon, { backgroundColor: theme.roles.positiveWash }]}><VimaGlyph name="check" color={theme.roles.positiveStrong} /></View>
        <VimaText variant="h3" style={styles.center}>{privatePoint && proposing?'Propuesta enviada':editing?'Lugar actualizado':'Lugar agregado'}</VimaText>
        <VimaText variant="bodySmall" style={styles.center}>{privatePoint ? (proposing ? 'Pendiente de aprobación. Todavía no aparece en el mapa.' : catalog.canPublish ? catalog.pending ? 'Guardado en el teléfono. Publicación pendiente.' : 'Publicado en Vima.' : 'Guardado en Mis puntos de interés.') : 'Ya puedes usar este lugar como destino.'}</VimaText>
        {privatePoint ? <VimaButton label="Volver al mapa" onPress={()=>{setSearchAction('results');flow.closeField();}} /> : null}
        {!(privatePoint && proposing) && <VimaButton label="Usar ahora" disabled={!contributedPlace} onPress={() => { if (contributedPlace) choosePlace(contributedPlace); }} />}
        <VimaButton secondary label="Agregar otro lugar" onPress={() => {
          resetPoint(); setContributedPlace(null); setSelectedCoordinate(null); setContributionName(''); setContributionReference('');
          setSearchAction('contribute-map');
        }} />
      </> : flow.field ? <>
        {!destinationSearchFloating ? searchField : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <VimaButton style={styles.fill} compact icon="place" secondary label="En el mapa" disabled={flow.pending}
            onPress={() => { dismissKeyboard(); moving.current = false; setAdjustFrom(undefined); setSelectedCoordinate(null); setSearchAction('map'); }} />
          {flow.field === 'destination' && personal.points && !flow.savedPicker &&
            <VimaButton style={styles.fill} compact secondary label="Agregar punto de interés" disabled={flow.pending} onPress={addPlace} />}
          {flow.field==='origin' && !flow.savedPicker ? <VimaButton style={styles.fill} compact icon="recenter" secondary label={flow.locationLoading ? 'Buscando GPS…' : flow.locationIssue ? 'Reintentar GPS' : 'Mi ubicación'}
            disabled={flow.pending || flow.locationLoading} onPress={() => { dismissKeyboard(); void flow.chooseFreshLocation(); }} /> : null}
        </View>
        {flow.field === 'origin' && !flow.savedPicker && !flow.locationLoading && flow.locationIssue && <>
          <VimaText variant="bodySmall" accessibilityLiveRegion="polite" style={[styles.center,{color:theme.roles.textSecondary}]}>
            {flow.locationIssue === 'permission' ? 'Permite la ubicación precisa en Ajustes o elige tu recogida en el mapa.'
              : flow.locationIssue === 'services' ? 'Activa la ubicación del teléfono o elige tu recogida en el mapa.'
              : flow.locationIssue === 'accuracy' ? 'La señal es imprecisa. Intenta al aire libre o elige tu recogida en el mapa.'
              : 'Vima no recibió una posición a tiempo. Reintenta o elige tu recogida en el mapa.'}
          </VimaText>
          {flow.locationIssue === 'permission' && <VimaButton compact secondary label="Abrir ajustes de Vima" onPress={() => {
            void Linking.openSettings().catch(() => Alert.alert('Permiso de ubicación', 'Abre Ajustes del teléfono, busca Vima y permite la ubicación precisa.'));
          }} />}
        </>}
        {personal.points && !flow.savedPicker ? <>
          {visiblePoints.length ? <VimaText variant="bodyMedium">Puntos de interés</VimaText> : null}
          {catalog.canPublish && personal.points.length > 0 ? <VimaText variant="caption" style={styles.center}>
            {catalog.pending ? 'Pendiente de sincronizar' : 'Tus puntos están publicados en Vima'}
          </VimaText> : null}
          {catalog.failed ? <TextAction label="Reintentar publicación" onPress={catalog.retry} /> : null}
          {visiblePoints.map(p=>
            <Fragment key={p.id}><PlaceRow place={stopForPoint(p)} presentation="list" onPress={()=>choosePlace(stopForPoint(p))} />
            {(catalog.canPublish || personal.points?.some(item=>item.id===p.id)) && <TextAction label="Administrar lugar" onPress={()=>setDetail(p)} />}</Fragment>)}
        </> : personal.error ? <VimaText variant="caption">No se pudieron leer tus puntos.</VimaText> : null}
        {flow.field === 'origin' && flow.origin && !flow.savedPicker && gateway.source === 'server' ?
          <VimaButton secondary compact label={'Ajustar recogida · hasta ' + pickupAdjustmentMaxMeters + ' m'} disabled={flow.pending}
            onPress={() => {
              dismissKeyboard(); moving.current = false; setSelectedCoordinate(null);
              setAdjustFrom(flow.referenceOrigin ?? flow.origin!);
              setRecenter(prev => ({coordinate: flow.origin!.coordinate, sequence: (prev?.sequence ?? 0) + 1, zoom: locationRecenterZoom}));
              setSearchAction('map');
            }} /> : null}
        {flow.savedPicker === 'home' || flow.savedPicker === 'work' ? <>
          <VimaButton secondary label="Usar mi ubicación actual" disabled={flow.locationLoading ||
            !flow.canUseCurrentLocation || flow.pending} onPress={() => { void flow.useCurrentLocationForSavedSlot(); }} />
          {flow.locationLoading ? <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>Obteniendo tu ubicación...</VimaText> :
            !flow.canUseCurrentLocation ? <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>Ubicación no disponible. Busca o elige en el mapa.</VimaText> : null}
        </> : null}
        {flow.search.trim() ? <>
          {flow.places.length ? <View testID="passenger-search-results" style={styles.searchResults}>
            {searchEntries.map(({ place, identity, entranceIndex }, index) => <PlaceRow highlighted={index === 0} key={identity} place={place} presentation="list"
              animateEntry={entranceIndex !== undefined && entranceIndex < 5} staggerIndex={entranceIndex} exit
              resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place)} />)}
          </View> : null}
          {flow.loadingPlaces && !flow.places.length ? <View accessible accessibilityLabel="Buscando lugares" style={[styles.searchSkeleton, presentation.field]}>
            <LoadingLines active={focused} />
          </View> : null}
          {flow.settledQuery && !flow.places.length && (!visiblePoints.length || flow.savedPicker) && !flow.error ? <>
            <View style={[styles.emptyIcon, { backgroundColor: theme.roles.locationWash }]}><VimaGlyph name="search" color={theme.roles.locationStrong} /></View>
            <VimaText variant="h3" style={styles.center}>No encontramos resultados</VimaText>

            <VimaButton label="Agregar lugar" onPress={() => {
              resetPoint();setPrivatePoint(false); setSelectedCoordinate(null); setContributionName(flow.search.trim()); setContributionReference('');
              setSearchAction('contribute-map');
            }} />
          </> : null}
        </> : <>
          {flow.favorites.length ? <><VimaText variant="bodyMedium">Favoritos</VimaText>
            {flow.favorites.map(place => <PlaceRow key={place.id} place={place} presentation="list" resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place)} />)}</> : null}
          {flow.recents.length ? <><VimaText variant="bodyMedium">Recientes</VimaText>
            {flow.recents.map(place => <PlaceRow key={place.id} place={place} presentation="list" resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place)} />)}</> : null}
          {flow.popular.length ? <><VimaText variant="bodyMedium">Populares en tu zona</VimaText>
            {flow.popular.map(place => <PlaceRow key={place.id} place={place} presentation="list" resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place)} />)}</> : null}
        </>}
        {personal.points && !flow.savedPicker && <>
          {flow.field !== 'destination' && <TextAction label="Agregar punto de interés" onPress={addPlace} />}
          {catalog.canPublish && catalog.review.length>0 && <TextAction label={'Revisar propuestas ('+catalog.review.length+')'} onPress={()=>{dismissKeyboard();setReviewSearch('');setReviewLimit(10);setReviewOpen(true);}}/>}
        </>}
      </> : reviewing ? <>
        {addressFields}
        {!reviewLocationsOnly && flow.loadingQuote ? <JourneyLoading once label="Calculando ruta y tarifa" active={focused} /> : null}
        {reviewLocationsOnly ? <VimaText variant="bodySmall" style={[styles.center, { color: theme.roles.textSecondary }]}>
          Confirma los puntos para ver las rutas sugeridas.
        </VimaText> : null}
        {gateway.saveFavorite && flow.destination ? <TextAction
          label={flow.favorites.some(place => (place.canonicalId ?? place.id) === (flow.destination?.canonicalId ?? flow.destination?.id))
            ? 'En Favoritos' : 'Agregar a Favoritos'} onPress={() => {
            const place = flow.destination!; const id = place.canonicalId ?? place.id;
            void (flow.favorites.some(favorite => (favorite.canonicalId ?? favorite.id) === id)
              ? flow.removeFavorite(id) : flow.saveFavorite(place));
          }} /> : null}
        <VimaButton label="Confirmar ubicaciones"
          disabled={flow.originStatus === 'automatic' && flow.locationLoading || !validDraft(flow.origin, flow.destination) || !routingOnMap && flow.phase !== 'home' && (!flow.quote || flow.loadingQuote)} onPress={() => {
            setMapUserControlled(false); setReviewedDraft(draftKey);
            setRouteFitRequestId(++routeFitSerial.current);
            void flow.confirmLocations();
            if (flow.phase === 'home' && flow.destination) flow.choosePlace(flow.destination, 'destination');
          }} />
      </> : flow.phase === 'home' && homePanel === 'favorites' ? <>
        <TextAction label="Volver" onPress={() => setHomePanel('home')} />
        <VimaText variant="bodyMedium" accessibilityRole="header">Lugares guardados</VimaText>
        <SavedSlotEntry label="Casa" place={flow.savedSlots.home} onChange={() => openSavedPicker('home')}
          onRemove={() => { void flow.removeSavedSlot('home'); }} />
        <SavedSlotEntry label="Trabajo" place={flow.savedSlots.work} onChange={() => openSavedPicker('work')}
          onRemove={() => { void flow.removeSavedSlot('work'); }} />
        {flow.favorites.map(place => <View key={place.id}>
          <PlaceRow place={place} resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place, 'destination')} />
          <TextAction label="Cambiar ubicación" onPress={()=>openSavedPicker('favorite',place.canonicalId ?? place.id)} />
          <TextAction danger label={`Eliminar ${place.name}`} onPress={() => { void flow.removeFavorite(place.canonicalId ?? place.id); }} />
        </View>)}
        <VimaButton secondary label="Agregar favorito" onPress={() => openSavedPicker('favorite')} />
      </> : flow.phase === 'home' && homePanel === 'recents' ? <>
        <TextAction label="Volver" onPress={() => setHomePanel('home')} />
        {flow.recents.map(place => <PlaceRow key={place.id} place={place} rich presentation="list" resolveMedia={gateway.resolvePlaceMedia}
          onPress={() => choosePlace(place, 'destination')} />)}
      </> : flow.phase === 'home' ? <>
        {homeExpanded ? <View style={[styles.recentHeader, styles.homeRecentHeader]}>
          <VimaText variant="bodyMedium" accessibilityRole="header" style={styles.homeRecentTitle}>Destinos recientes</VimaText>
          {flow.recents.length > homeRecentLimit ? <TextAction label="Ver todos" onPress={() => setHomePanel('recents')} /> : null}
        </View> : null}
        {flow.recents.slice(0, homeRecentLimit).map((place) => <PlaceRow key={place.id} place={place} presentation="shortcut"
          disambiguate={flow.recents.some(other => other.id !== place.id && other.name === place.name)}
          onPress={() => choosePlace(place, 'destination')} />)}
        {!homeExpanded && flow.recents.length > 1 ? <TextAction label="Ver todos" onPress={() => setHomePanel('recents')} /> : null}
        {!flow.recents.length ? <VimaText variant="bodySmall" style={{ textAlign:"center", color: theme.roles.textSecondary }}>Tus destinos confirmados aparecerán aquí.</VimaText> : null}
      </> : compactConfirmation ? <>
        {flow.loadingQuote ? <JourneyLoading once label="Calculando ruta y tarifa" active={focused} /> : null}
        {flow.quote ? <RouteSelectionSummary key={flow.quote.id} quote={flow.quote} options={mapRouteSelection?.options ?? []}
          disabled={!flow.canChooseRoute} onChoose={flow.chooseRoute} /> : null}
        <VimaButton label={flow.checkingPickup ? 'Verificando recogida…' : 'Solicitar viaje'} onPress={() => { void flow.submit().then(status => {
            if (status === 'gps-error') Alert.alert('Revisa tu ubicación', 'No pudimos confirmar el GPS. Selecciona el origen en el mapa.');
            if (status === 'gps-updated') Alert.alert('Cambió tu ubicación', 'Confirma la nueva recogida y revisa la tarifa antes de solicitar.');
          }); }} haptic="requestRide"
          loading={flow.phase === 'requesting'} disabled={!flow.canSubmit} />
      </> : flow.phase === 'confirm' || flow.phase === 'requesting' ? <>
        {addressFields}
        {flow.destination ? <DestinationSummary place={flow.destination} resolveMedia={gateway.resolvePlaceMedia} /> : null}
        {flow.loadingQuote ? <JourneyLoading once label="Calculando ruta y tarifa" active={focused} /> : null}
        {flow.quote ? <>
          <View style={styles.metrics}>
            <Metric icon="car" value={`${flow.quote.durationMinutes} min`} label="Duración" />
            <Metric icon="route" value={`${flow.quote.distanceKm} km`} label="Distancia" />
            <Metric icon="payment" value={quotePrice ? money(quotePrice.amount, quotePrice.currency) : 'Precio no disponible'}
              label={quotePrice ? 'Precio estimado' : 'Sin tarifa'} emphasis={!!quotePrice} />
          </View><RouteNotices quote={flow.quote} />
          <View style={[styles.paymentRow, { backgroundColor: theme.roles.subtleSurface }]}><View style={[styles.paymentIcon,
            { backgroundColor: theme.roles.elevatedSurface }]}><VimaGlyph name="payment" color={theme.roles.control} /></View>
            <VimaText variant="bodySmall" style={[styles.fill, !flow.quote.paymentMethod && { color: theme.roles.textSecondary }]}>{flow.quote.paymentMethod ?? 'Método de pago no configurado'}</VimaText>
          </View>
        </> : null}
        <VimaButton label={flow.checkingPickup ? 'Verificando recogida…' : 'Solicitar viaje'} onPress={() => { void flow.submit().then(status => {
            if (status === 'gps-error') Alert.alert('Revisa tu ubicación', 'No pudimos confirmar el GPS. Selecciona el origen en el mapa.');
            if (status === 'gps-updated') Alert.alert('Cambió tu ubicación', 'Confirma la nueva recogida y revisa la tarifa antes de solicitar.');
          }); }} haptic="requestRide"
          loading={flow.phase === 'requesting'} disabled={!flow.canSubmit} />
      </> : flow.trip && ['completed', 'cancelled', 'expired'].includes(flow.phase) ? <JourneyClosure trip={flow.trip} onHome={goHome} /> : assignment ? <>
        <JourneyStatus online={flow.connection === "online"} approaching={approaching} key={flow.trip?.requestState} trip={flow.trip!} />
        {['IN_PROGRESS','PAYMENT_PENDING'].includes(flow.trip?.requestState ?? '') ?
          <View style={[styles.driverCard, presentation.card]}>
            <VimaText variant="bodyMedium" style={styles.center}>{assignment.driver.name} · {assignment.vehicle.plate}</VimaText>
            <VimaText variant="bodySmall" style={styles.center}>{assignment.vehicle.name} · {assignment.vehicle.color}</VimaText>
          </View> : <View style={[styles.driverCard, presentation.card]}>
          <View style={[styles.row,{flexWrap:'wrap',justifyContent:'center'}]}>
            <View style={[styles.avatar, { backgroundColor: theme.roles.positiveWash }]}><VimaGlyph name="profile" color={theme.roles.positiveStrong} /></View>
            <View style={{flexGrow:1,flexShrink:1,flexBasis:108}}><VimaText variant="bodyMedium">{assignment.driver.name}</VimaText>
              <View style={styles.rating}>{assignment.driver.rating != null ? <VimaGlyph name="star" color={theme.roles.warning} /> : null}
                <VimaText variant="bodySmall" style={{flexShrink:1,color:theme.roles.textSecondary}}>{assignment.driver.rating ?? 'Nuevo conductor · Sin valoraciones'}</VimaText></View>
            </View>
          {['ASSIGNED', 'ARRIVED_PICKUP'].includes(flow.trip?.requestState ?? 'ASSIGNED') ? <View style={[styles.pin, { backgroundColor: theme.roles.positiveWash }]}><VimaText variant="caption" style={{ color: theme.roles.positiveStrong }}>PIN</VimaText>
            <VimaText variant="h2" style={{letterSpacing:3,fontVariant:['tabular-nums']}} selectable accessibilityLabel={`PIN ${assignment.pin.split('').join(' ')}`}>{assignment.pin}</VimaText></View> : null}
          </View>
          <View style={[styles.vehicle,{paddingTop:10,borderTopWidth:1,borderTopColor:theme.roles.border}]}>
            {vehicleImage ? <Image source={vehicleImage} style={styles.vehicleImage} resizeMode="contain"
              accessibilityLabel={boundaries.vehicleImage ? 'Imagen del vehículo' : 'Ilustración del modelo del vehículo'} />
              : <View style={[styles.vehicleImage, { backgroundColor: theme.roles.subtleSurface }]} accessible accessibilityLabel="Imagen del vehículo no disponible"><VimaGlyph name="car" color={theme.roles.control} /></View>}
            <View style={styles.fill}><VimaText variant="bodyMedium">{assignment.vehicle.name}</VimaText>
              <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>{assignment.vehicle.color}</VimaText>
              <VimaText variant="h3" style={{letterSpacing:1,color:theme.roles.positiveStrong}} selectable>{assignment.vehicle.plate}</VimaText>
              {!boundaries.vehicleImage && modelImage ? <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>Ilustración del modelo</VimaText> : null}
            </View>
          </View>
        </View>}
        {boundaries.tripSafety && flow.trip && ['ASSIGNED','ARRIVED_PICKUP','IN_PROGRESS'].includes(flow.trip.requestState ?? '') ?
          <VimaButton secondary compact icon="shield" label="Seguridad y compartir viaje" onPress={() => boundaries.tripSafety?.(flow.trip!)} /> : null}
        {boundaries.communicationAvailable ? <View style={styles.row}>
          <VimaButton style={styles.fill} secondary communication icon="phone" label="Llamar" onPress={() => boundaries.call(assignment)} disabled={blocked} />
          <VimaButton style={styles.fill} secondary icon="shield" label="Seguridad" onPress={() => boundaries.safety(assignment)} />
        </View> : null}
        {['ASSIGNED', 'ARRIVED_PICKUP'].includes(flow.trip?.requestState ?? 'ASSIGNED')
          ? <TextAction danger label="Cancelar viaje" onPress={() => Alert.alert('¿Cancelar viaje?', 'Tu conductor recibirá la cancelación.', [
            { text: 'Continuar con el viaje', style: 'cancel' },
            { text: 'Cancelar viaje', style: 'destructive', onPress: () => { void flow.act('cancel'); } },
          ])} disabled={blocked} />
          : flow.trip?.requestState === 'IN_PROGRESS'
            ? <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary, textAlign: 'center' }}>Si necesitas terminar antes, avisa al conductor.</VimaText>
            : null}

        {flow.trip?.lifecycle?.disputeId ? <VimaText variant="caption" selectable>Referencia de pago: {flow.trip.lifecycle.disputeId}</VimaText> : null}
      </> : matching ? <>
        <View onLayout={(event) => { pulseHeight.current = event.nativeEvent.layout.y + event.nativeEvent.layout.height;
          setPulseVisible(scrollOffset.current < pulseHeight.current); }}>
          <SearchPulse visible={focused && pulseVisible} expanded={flow.phase === 'expanding'} cycle={searchCycle} />
        </View>
        <ElementEntrance key={`matching-copy:${flow.phase}`} timing={motionTimings.state} style={styles.matchingCopy}>
          <VimaText variant="h3" style={styles.matchingTitle}>{flow.phase === 'prolonged'
            ? 'Aún buscamos un conductor' : 'Buscando un conductor\ncerca de ti...'}</VimaText>
          <VimaText variant="bodySmall" style={[styles.center, { color: theme.roles.textSecondary }]}>{flow.phase === 'prolonged'
            ? `La búsqueda puede durar hasta ${Math.ceil(matchingPolicy.limitMs / 60_000)} minutos.\nPuedes editar o cancelar.` : flow.phase === 'expanding'
              ? 'Aún no hay un conductor asignado. Puedes cancelar en cualquier momento.' : 'Buscamos conductores disponibles. Puedes cancelar en cualquier momento.'}</VimaText>
        </ElementEntrance>
        {flow.phase === 'prolonged' ? <>
          <View style={styles.matchingActions}>
          <VimaButton style={styles.fill} secondary compact label="Editar" onPress={() => { void edit(); }} disabled={blocked} />
          {boundaries.schedule ? <VimaButton style={styles.fill} secondary compact label="Programar" onPress={() => { void schedule(); }} disabled={blocked} /> : null}
          <VimaButton style={styles.fill} secondary danger label="Cancelar" onPress={() => { void flow.act('cancel'); }} disabled={blocked} />
          </View>
        </> : <View style={styles.matchingActions}>
          <VimaButton style={styles.fill} secondary danger label="Cancelar" onPress={() => { void flow.act('cancel'); }} disabled={blocked} />
        </View>}
      </> : null}
      </View>
    </ScrollView>
  </Animated.View></PassengerScenePresence>;
  return <View testID="passenger-root" style={[styles.root, { backgroundColor: theme.roles.background }]}>
    <View testID="passenger-map-surface" collapsable={false} style={styles.primarySurface}
      onLayout={(event) => { setHeight(event.nativeEvent.layout.height); setMapWidth(event.nativeEvent.layout.width); setMapLayoutNavHeight(navHeight); }}>
      <PassengerRideShell trip={flow.trip} mapViewportStyle={[styles.mapViewport, { backgroundColor: theme.roles.background }]}
        map={{ ref: nativeMap, dragPan: !lifted, compass: false, compactCredits: homeFloatingSearch ? {
          top: topInset + 10, ready: focused && mapReady && !mapFailed && flow.activeReady && settledSheetHeight !== undefined,
        } : undefined,
          onRegionIsChanging: event => { if (Number.isFinite(event.nativeEvent.bearing)) setMapBearing(event.nativeEvent.bearing); },
          onRegionWillChange: event => {
            if (fixedPin) { moving.current = true; pinRevision.current++; setSelectedCoordinate(null); }
            locationVisibility.start();
            if ((reviewLocationsOnly || followTrip) && event.nativeEvent.userInteraction) setMapUserControlled(true);
            if (compactConfirmation) setSettledCamera(undefined);
          }, onRegionDidChange: event => {
            moving.current = false;
            if (fixedPin) capturePin();
            if (compactConfirmation) setSettledCamera(++cameraRevision.current);
          if (Number.isFinite(event.nativeEvent.bearing)) setMapBearing(event.nativeEvent.bearing);
          locationVisibility.settled();
          const target = pendingCenter.current;
          if (target && !event.nativeEvent.userInteraction && event.nativeEvent.center.every((value, i) => Math.abs(value - target[i]!) < 0.00001)) {
            pendingCenter.current = null; setRecentering(false); setCentered(true);
            void semanticHaptics('pinCorrect');
          }
        }, onTouchMove: event => {
          if (!holding.current || !lifted) return;
          const { locationX, locationY, touches } = event.nativeEvent;
          if (touches.length > 1) return closeQuick();
          moveQuickPin(locationX, locationY, false);
        }, onTouchEnd: event => {
          if (!holding.current) return;
          holding.current=false;
          if (lifted) moveQuickPin(event?.nativeEvent.locationX, event?.nativeEvent.locationY, true);
        }, onTouchCancel: () => { if (holding.current || lifted) closeQuick(); },
        onTouchStart: event => {
          if ((event?.nativeEvent.touches?.length ?? 1)>1) closeQuick();
          else if (lifted) closeQuick();
          else holding.current=quickEnabled;
          centerAttempt.current++; pendingCenter.current = null; setRecentering(false); dismissKeyboard();
          if (!reviewLocationsOnly && !followTrip) setMapUserControlled(true); },
          onLongPress: quickEnabled ? event => {
            if (!holding.current) return;
            let coordinate:Coordinate;
            try { coordinate=normalizeCoordinate(event.nativeEvent.lngLat); } catch { return; }
            setIncident(null); setLayersOpen(false); setMapUserControlled(true);
            void semanticHaptics('buttonChip');
            setLifted(true);
            setQuick({coordinate,x:event.nativeEvent.point[0],y:event.nativeEvent.point[1]});
          } : undefined,
          onPress: event => { setIncident(null); if (!privatePoint && searchAction === 'contribute-map') setSelectedCoordinate(normalizeCoordinate(event.nativeEvent.lngLat)); },
          onDidFinishLoadingMap: () => { setMapReady(true); setMapFailed(false); }, onDidFailLoadingMap: () => setMapFailed(true) }}
        mapOverlay={fixedPin && mapReady && !mapFailed ? <View pointerEvents="none" testID="passenger-fixed-pin"
          style={{ position: 'absolute', left: mapWidth / 2 - 15, top: pinY - (flow.field === 'origin' ? 18 : 36), width: 30, height: 36, alignItems: 'center' }}>
          <PinArt invalid={outside} origin={flow.field === 'origin'} />
        </View> : compareRoutes && mapReady && !mapFailed && focused && mapRouteSelection
          ? <RouteMapOptions key={routeCardsKey} {...mapRouteSelection} map={nativeMap} cameraRevision={settledCamera}
            width={mapWidth} top={topChromeOcclusion} onHeightChange={reportRouteCardsHeight} /> : null}
        mapContent={<PassengerMap nearby={approaching !== undefined && approaching <= 30} pointCategories={pointCategories} onPointPress={homeFloatingSearch && !flow.pending ? setDetail : undefined} personalPoints={catalog.points} quote={reviewLocationsOnly ? undefined : flow.quote}
          alternateRoutes={compareRoutes ? flow.routeChoices.filter(option => option.id !== flow.quote?.id) : undefined} assignment={assignment} requestState={flow.trip?.requestState} origin={flow.origin} destination={flow.destination}
          currentLocation={flow.currentLocation} onIncidentSelect={pickingMap ? undefined : setIncident}
          home={flow.phase === 'home' && !flow.destination}
          ready={mapReady} placingPoint={!!flow.field && searchAction === 'contribute-map'} searchPresentationActive={flow.field !== null}
          recenter={recenter} fitRoute={routeFit} northRequest={northRequest} layers={mapLayers} displayKeyAvailable={hasDisplayKey} active={focused}
          adjustment={adjusting ? {reference:adjusting.coordinate, meters:pickupAdjustmentMaxMeters, outside} : undefined}
          manualSelection={quick && quickEnabled ? {lifted,pressed:!lifted,coordinate:quick.coordinate,kind:'destination'} : placingEntrance && building && searchAction==='contribute-map' ? {coordinate:building,kind:'origin'} : !privatePoint && searchAction === 'contribute-map' && selectedCoordinate ? { coordinate: selectedCoordinate,
            kind: 'destination' } : null}
          cameraMode={routeViewportActive || mapUserControlled ? 'user-controlled' : 'automatic'} config={mapConfig}
          topOcclusion={topOcclusion}
          centerRouteInViewport={pinOnlyViewport || compactConfirmation}
          locationsOnly={pinOnlyViewport} bearing={mapBearing}
          controlsRail={controlsRail && { ...controlsRail, left: controlsRail.left - passengerMapInset }}
          mapControlsVisible={controlsVisible}
          homeBottomOcclusion={homeFloatingSearch ? bottomFootprint : undefined}
          sheetHeight={(interaction ? sheetFrameHeight - interaction.targetOffset : sheetFrameHeight * t.components.bottomSheetSnapPointsPercent[snap]! / 100) + (panel.enabled ? panelGeometry.rise : 0)} />}
        sheet={{ interaction, header, floating: homeFloatingSearch ? false : 'passenger',
          backdrop: homeFloatingSearch ? <HomeBackdrop /> : <RideBackdrop bottom={10} />,
          onSnap: homeFloatingSearch ? settleHome : panel.enabled ? panel.onSnap : undefined,
          folded: flow.trip?.requestState === "IN_PROGRESS" ? panel.folded : undefined, openHeight: panel.openHeight,
          waitForGeometry: true, hitTestPolicy: detachedPanel ? 'content-only' : 'sheet',
          style: styles.detachedSheet, onVisibleHeightChange: reportVisibleSheetHeight }}
        renderPhase={() => content} />
      {panel.folded && assignment && flow.trip && <View style={{position:'absolute', left:16, bottom:bottomInset + 94}}>
        <VimaButton secondary compact icon="shield" label="Seguridad" onPress={() => {
          if (boundaries.tripSafety) boundaries.tripSafety(flow.trip!);
          else boundaries.safety(assignment);
        }} />
      </View>}
      {detail && <Modal transparent animationType="none" onRequestClose={()=>setDetail(undefined)}>
        <View style={{flex:1,justifyContent:'flex-end',padding:16,paddingBottom:bottomInset+16,backgroundColor:'rgba(6,30,35,0.32)'}}>
          <Pressable accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={()=>setDetail(undefined)}/>
          <ScrollView style={{flexGrow:0,maxHeight:'85%',borderRadius:28,backgroundColor:theme.roles.elevatedSurface}}
            contentContainerStyle={{padding:20,gap:12}}>
            <VimaText variant="bodySmall" style={{textAlign:'center',color:theme.roles.positiveStrong}}>{pointTypes[(point?.category ?? detail.category) as keyof typeof pointTypes]??'Punto de interés'}</VimaText>
            <VimaText variant="h3" style={styles.center}>{point?.name ?? detail.name}</VimaText>
            <VimaText variant="bodySmall" style={styles.center}>{point?.address ?? detail.address}</VimaText>
            {point?.entrance && <VimaText variant="caption" style={styles.center}>Llegada por el acceso vehicular marcado</VimaText>}
            {!flow.field && <VimaButton label="Viajar aquí" disabled={savingPoint || flow.pending} onPress={()=>{
              setDetail(undefined);choosePlace(point?stopForPoint(point):detail,'destination');
            }}/>}
            {manageable && point && (published || !catalog.canPublish && !catalog.waiting) && <>
              <VimaButton secondary compact label="Editar lugar" disabled={savingPoint} onPress={()=>editPoint(point)}/>
              <TextAction label="Eliminar lugar" danger disabled={savingPoint} onPress={()=>deletePoint(point,!!published)} />
            </>}
            <TextAction label="Cerrar" onPress={()=>setDetail(undefined)}/>
          </ScrollView>
        </View>
      </Modal>}
      <View testID="passenger-top-chrome" pointerEvents="box-none" style={[styles.topChrome, { top: topInset + 8 }]}>
          {!homeNormal && !matching && !assignment && flow.phase !== 'requesting' ? <Animated.View style={backPress.style}><Pressable accessibilityRole="button" accessibilityLabel="Volver"
            onPressIn={backPress.onPressIn} onPressOut={backPress.onPressOut} onPress={goBack}
            style={({ pressed }) => [styles.headerSide, { backgroundColor: theme.roles.elevatedSurface },
              pressed && presentation.pressed]}><VimaGlyph name="back" color={theme.roles.control} /></Pressable></Animated.View> : null}
        {reviewOpen && catalog.canPublish && <Modal transparent animationType="none" onRequestClose={()=>setReviewOpen(false)}>
          <View style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(6,30,35,0.32)',padding:16,paddingBottom:bottomInset+16}}>
            <View style={{maxHeight:'85%',padding:16,gap:12,borderRadius:26,backgroundColor:theme.roles.elevatedSurface}}>
              <VimaText variant="h3" style={styles.center}>Propuestas de lugares · {queue.count}</VimaText>
              <TextInput accessibilityLabel="Filtrar propuestas" value={reviewSearch} maxLength={80}
                placeholder="Nombre, categoría o dirección" placeholderTextColor={theme.roles.textSecondary}
                onChangeText={value=>{setReviewSearch(value);setReviewLimit(10);}}
                style={{minHeight:46,paddingHorizontal:14,borderRadius:16,color:theme.roles.textPrimary,backgroundColor:theme.roles.background}} />
              <ScrollView keyboardShouldPersistTaps="handled" style={{flexShrink:1}}>
                {!!catalog.review.length && !queue.count && <VimaText variant="bodySmall" style={styles.center}>Sin coincidencias</VimaText>}
                {!catalog.review.length && <VimaText variant="bodySmall" style={styles.center}>No quedan propuestas pendientes.</VimaText>}
                {queue.rows.map(({item,warning})=><View key={item.id} style={{paddingVertical:14,gap:8,borderBottomWidth:1,borderColor:theme.roles.border}}>
                  <View style={styles.row}>
                    <Image source={landmarkArtwork(item.category)} style={{width:30,height:30}} />
                    <VimaText variant="bodyMedium" style={styles.fill}>{item.name}</VimaText>
                  </View>
                  <VimaText variant="bodySmall">{pointTypes[item.category]} · {item.address}</VimaText>
                  {warning && <VimaText variant="bodyMedium" style={{padding:10,borderRadius:12,backgroundColor:theme.roles.background}}>{warning}</VimaText>}
                  <VimaText variant="caption">Lugar · {item.coordinate[1]}, {item.coordinate[0]}</VimaText>
                  {item.entrance && <VimaText variant="caption">Acceso · {item.entrance.coordinate[1]}, {item.entrance.coordinate[0]}</VimaText>}
                  <View style={{flexDirection:'row',gap:8}}>
                    {(['reject','approve'] as const).map(action=><VimaButton key={action} style={styles.fill} compact disabled={savingPoint}
                      label={action==='approve'?'Aprobar':'Rechazar'} secondary={action==='reject'} onPress={()=>{
                        Alert.alert(action==='approve'?'¿Publicar en Vima?':'¿Rechazar propuesta?',warning ? item.name+'\n'+warning : item.name,[
                          {text:'Cancelar',style:'cancel'},
                          {text:action==='approve'?'Publicar':'Rechazar',onPress:async()=>{
                            setSavingPoint(true);
                            try {await catalog.moderate(action,item);}
                            catch {Alert.alert('No se pudo completar la revisión','Actualiza la lista e inténtalo de nuevo.');}
                            finally {setSavingPoint(false);}
                          }}]);
                      }}/>)}
                  </View>
                </View>)}
                {queue.rows.length < queue.count && <VimaButton secondary label="Ver más propuestas" onPress={()=>setReviewLimit(n=>n+10)} />}
              </ScrollView>
              <VimaButton secondary label="Cerrar" onPress={()=>setReviewOpen(false)}/>
            </View>
          </View>
        </Modal>}
        {quick && !lifted && quickEnabled && <MapQuickActions point={quick.coordinate} x={quick.x + passengerMapInset} y={quick.y} width={mapWidth} height={height}
          close={closeQuick} slots={flow.savedSlots} save={flow.storePlace} reverse={gateway.reversePlace}
          travel={()=>{ closeQuick(); setMapUserControlled(false); void flow.chooseMapCoordinate(quick.coordinate,'destination'); }}
          add={personal.points ? ()=>{ closeQuick(); addPlace(); setBuilding(quick.coordinate);
            setSelectedCoordinate(quick.coordinate); setSearchAction('contribute-form'); } : undefined} />}
        {filtersOpen && <Modal transparent animationType="none" onRequestClose={()=>setFiltersOpen(false)}>
          <View style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(6,30,35,0.32)',padding:16,paddingBottom:bottomInset+16}}>
            <Pressable accessibilityLabel="Cerrar filtros" style={StyleSheet.absoluteFill} onPress={()=>setFiltersOpen(false)}/>
            <View style={{maxHeight:'82%',padding:16,gap:12,borderRadius:26,backgroundColor:theme.roles.elevatedSurface}}>
              <VimaText variant="h3" style={styles.center}>Lugares en el mapa</VimaText>
              {personal.points && homeFloatingSearch && <VimaButton compact label="Agregar punto de interés" onPress={addPlace} />}
              <VimaText variant="caption" style={styles.center}>{pointCategories.length} de {Object.keys(pointTypes).length} categorías activas</VimaText>
              <View style={{flexDirection:'row',gap:10}}>
                <VimaButton style={styles.fill} compact secondary label="Todos" onPress={()=>setPointCategories(Object.keys(pointTypes))}/>
                <VimaButton style={styles.fill} compact secondary label="Ninguno" onPress={()=>setPointCategories([])}/>
              </View>
              <ScrollView style={{flexShrink:1}}>
                {Object.entries(pointGroups).map(([group,keys])=>{
                const count=keys.filter(key=>pointCategories.includes(key)).length;
                return <View key={group}>
                <Pressable accessibilityRole="checkbox" accessibilityLabel={group}
                  accessibilityState={{checked: count===keys.length ? true : count ? 'mixed' : false}}
                  onPress={()=>setPointCategories(current=>keys.every(k=>current.includes(k)) ?
                    current.filter(k=>!keys.some(v=>v===k)) : [...new Set([...current,...keys])])}
                  style={{minHeight:46,flexDirection:'row',alignItems:'center',paddingHorizontal:12,
                    borderRadius:14,backgroundColor:theme.roles.locationWash}}>
                  <VimaText variant="bodyMedium" style={styles.fill}>{group}</VimaText>
                  <VimaText variant="bodySmall" style={{color:theme.roles.positiveStrong}}>{count} / {keys.length}</VimaText>
                </Pressable>
                {keys.map(key=>{
                  const label=pointTypes[key];
                  const checked=pointCategories.includes(key);
                  return <Pressable key={key} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked}}
                    onPress={()=>setPointCategories(current=>current.includes(key)?current.filter(k=>k!==key):[...current,key])}
                    style={{minHeight:48,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:8}}>
                    <Image source={landmarkArtwork(key)} accessible={false} resizeMode="contain" style={{width:30,height:30}}/>
                    <VimaText variant="bodyMedium" style={styles.fill}>{label}</VimaText>
                    <View style={{width:24,height:24,borderRadius:8,borderWidth:1,borderColor:checked?theme.roles.positiveStrong:theme.roles.textSecondary,
                      backgroundColor:checked?theme.roles.locationWash:'transparent',alignItems:'center',justifyContent:'center'}}>
                      {checked && <VimaGlyph name="check" size={16} color={theme.roles.positiveStrong}/>}
                    </View>
                  </Pressable>;
                })}
                </View>;})}
              </ScrollView>
              <VimaButton label="Ver mapa" onPress={()=>setFiltersOpen(false)}/>
            </View>
          </View>
        </Modal>}
        <View style={styles.themeToggle}><VimaThemeToggle segmented touchSize={44} /></View>
      </View>
      {confirmationPillVisible ? <FloatingScreenTitle
        title={compareRoutes ? 'Elige tu ruta' : 'Confirma tu viaje'}
        top={topFrameShift + confirmationPillTop} width={mapWidth}
        testID="passenger-confirmation-pill" /> : null}
      {controlsVisible ? <View pointerEvents="box-none" testID="passenger-map-controls"
        style={[styles.mapControls, { bottom: bottomFootprint + controlsBottomGap }]}>
        <MapControls places={showPlaces?{open:()=>{setLayersOpen(false);setFiltersOpen(true);},filtered:pointCategories.length!==Object.keys(pointTypes).length}:undefined} available={hasDisplayKey} layers={mapLayers} roundedSquare
          compass={<MapCompass bearing={mapBearing} ready={compassFits} roundedSquare
            onPress={() => setNorthRequest(value => (value ?? 0) + 1)} />}
          recenter={recenterVisible ? {
            label: followTrip ? 'Seguir vehículo' : routeCanRecenter ? pinOnlyViewport ? 'Recentrar ubicaciones' : 'Recentrar ruta' : 'Tu ubicación',
            busy: recentering || (!routeCanRecenter && !followTrip && !flow.currentLocation && flow.locationLoading), centered: centered && !routeCanRecenter,
            active: followTrip || routeCanRecenter ? mapUserControlled : locationVisibility.outside, onPress: recenterMap,
          } : undefined}
          open={layersOpen} onOpen={() => setLayersOpen((value) => !value)} onToggle={toggleMapLayer} />
      </View> : null}
      {incident && (interaction?.targetOffset ?? sheetFrameHeight) > chromeBottom + 100 ? <IncidentCard details={incident}
        topOffset={topFrameShift + chromeBottom + 12} maxHeight={Math.min(200, (interaction?.targetOffset ?? sheetFrameHeight) - chromeBottom - 24)} onClose={() => setIncident(null)} /> : null}
      {!mapFailed && flow.phase === 'home' && !flow.field && !reviewing && (flow.originStatus === 'loading' || flow.originStatus === 'unavailable') ?
        <ElementEntrance style={[styles.mapStatus, presentation.floating, { top: topFrameShift + chromeBottom + 12 }]}><Animated.View style={locationErrorPress.style}><Pressable accessibilityRole="button" accessibilityLabel="Origen"
          onPressIn={locationErrorPress.onPressIn} onPressOut={locationErrorPress.onPressOut}
          onPress={() => openField('origin')} style={styles.row}>{flow.originStatus === "loading" || flow.locationLoading ? <VimaGlyph name="recenter" color={theme.roles.location} /> : <VimaGlyph name="info" color={theme.roles.location} />}<VimaText variant="caption" accessibilityLiveRegion="polite">
          {flow.originStatus === 'loading' || flow.locationLoading ? 'Obteniendo tu ubicación...' :
            flow.locationIssue === 'permission' ? 'Activa el permiso de ubicación o elige en el mapa' :
            flow.locationIssue === 'services' ? 'Activa el GPS o elige en el mapa' :
            flow.locationIssue === 'accuracy' ? 'Señal imprecisa · Elige tu recogida' :
            flow.locationIssue === 'timeout' ? 'Sin señal GPS · Elige tu recogida' : 'No se pudo obtener tu ubicación'}</VimaText></Pressable></Animated.View></ElementEntrance> : null}
      {mapFailed ? <View style={[styles.mapStatus, presentation.floating, { top: topFrameShift + chromeBottom + 12 }]}><VimaGlyph name="warning" color={theme.roles.warning} />
        <VimaText variant="caption">No se pudo cargar el mapa</VimaText></View> : null}
    </View>
    <PassengerBottomNavigation visible={navVisible} bottomInset={bottomInset} onHome={goHome}
      onTrips={boundaries.trips} onPayments={boundaries.payments} onProfile={boundaries.account} />
    <VimaLaunchSurface active={focused} ready={(mapReady || mapFailed) && settledSheetHeight !== undefined && mapWidth > 0} />
    {boundaries.renderRestoration?.({ ready: flow.activeReady, error: flow.activeError, offline: flow.connection === 'offline', retry: flow.retry })}
  </View>;
}

function HomeBackdrop() {
  const theme = useVimaTheme();
  return <View pointerEvents="none" style={StyleSheet.absoluteFill} accessible={false}>
    <HorizonGlass home />
    <View testID="passenger-panel-background" pointerEvents="none" style={[styles.homePanelBackground,
      { backgroundColor: theme.roles.passengerPanel }]} />
    <View testID="passenger-panel-crown" style={styles.homeCardCrown}>
      <Image source={require('../../../assets/passenger/home-crown.png')} resizeMode="stretch"
        style={[styles.homeCardCrownImage, { tintColor: theme.roles.passengerPanel }]} />
    </View>
  </View>;
}

function SmallPin({ color }: { color: string }) {
  const theme = useVimaTheme();
  return <View accessible={false} style={styles.pinBox}><View style={[styles.pinShape, { backgroundColor: color }]} />
    <View style={[styles.pinCore, { backgroundColor: theme.roles.onAction }]} /></View>;
}
function FloatingScreenTitle({ title, top, width, testID }: { title: string; top: number; width: number; testID: string }) {
  const theme = useVimaTheme();
  return <ElementEntrance key={title} testID={testID} pointerEvents="none" exit
    timing={motionTimings.state} style={[styles.floatingTitle, { top, maxWidth: width ? Math.max(112, width - 216) : '42%',
      backgroundColor: theme.roles.elevatedSurface }]}>
    <VimaText variant="bodyMedium" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} accessibilityRole="header"
      style={[styles.floatingTitleText, { color: theme.roles.textPrimary }]}>{title}</VimaText>
  </ElementEntrance>;
}
function StatusNotice({ children, retry = false }: { children: string; retry?: boolean }) {
  return <VimaNotice icon={retry ? 'refresh' : 'info'} variant="caption" style={styles.notice}>{children}</VimaNotice>;
}
function OriginField({ place, status, onPress, embedded = false }: {
  place: Place | null; status: OriginStatus; onPress: () => void; embedded?: boolean;
}) {
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  return <Animated.View style={feedback.style}><Pressable testID="passenger-origin-row"
    accessibilityRole="button" accessibilityLabel="Origen" onPress={onPress}
    onPressIn={feedback.onPressIn} onPressOut={feedback.onPressOut}
    style={({ pressed }) => [styles.originField, presentation.field, embedded && styles.embeddedAddressField,
      pressed && presentation.pressed]}>
    <PinArt small origin />
    <View style={styles.fill}>
      <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>Origen</VimaText>
      <VimaText variant="bodySmall">{status === 'loading' ? 'Obteniendo tu ubicación...' : status === 'unavailable'
        ? 'No se pudo obtener tu ubicación' : status === 'automatic' ? 'Tu ubicación actual' : place?.name}</VimaText>
      {place?.address ? <VimaText variant="caption" style={{ color: theme.roles.textSecondary }} numberOfLines={1}>{place.address}</VimaText> : null}
    </View>
    <VimaGlyph name="chevron" />
  </Pressable></Animated.View>;
}
function AddressField({ label, place, color, onPress, disabled, embedded = false, rowTestID }: {
  label: string; place?: Place | null; color: string; onPress?: () => void; disabled?: boolean; embedded?: boolean; rowTestID?: string;
}) {
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  return <Animated.View style={feedback.style}><Pressable testID={rowTestID}
    onPress={onPress} disabled={disabled} accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={`${label} ${place?.name ?? ''}`}
    onPressIn={onPress && !disabled ? feedback.onPressIn : undefined} onPressOut={onPress && !disabled ? feedback.onPressOut : undefined}
    style={({ pressed }) => [styles.address, embedded && styles.embeddedAddressField, pressed && !disabled && presentation.pressed]}>
    {rowTestID === 'passenger-stop-row' ? <SmallPin color={color} /> : <PinArt small origin={rowTestID === 'passenger-origin-row'} />}
    <View style={styles.fill}><VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>{label}</VimaText>
      <VimaText variant="bodySmall" style={!place && { color: theme.roles.textSecondary }} numberOfLines={1}>{place?.name ?? label}</VimaText>
      {place ? <VimaText variant="caption" style={{ color: theme.roles.textSecondary }} numberOfLines={1}>{place.address}</VimaText> : null}</View>
  </Pressable></Animated.View>;
}
function PlaceRow({ place, onPress, resolveMedia, rich = false, highlighted = false, presentation = 'card', disambiguate = false, animateEntry = false, staggerIndex, exit = false }: { place: PlaceSuggestion; onPress: () => void;
  resolveMedia?: PassengerGateway['resolvePlaceMedia']; rich?: boolean; highlighted?: boolean; presentation?: 'card' | 'list' | 'shortcut'; disambiguate?: boolean; animateEntry?: boolean;
  staggerIndex?: number; exit?: boolean }) {
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const presentationStyles = usePassengerPresentation();
  const shortcut = presentation === 'shortcut';
  const subtitle = place.id.startsWith('personal-')
    ? place.address.replace(/^Acceso(?: vehicular$| · )/i,'').trim() : place.address;
  const showSubtitle = /[a-z0-9áéíóúüñ]/i.test(subtitle);
  const distance = exit && typeof place.distanceMeters === 'number'
    ? place.distanceMeters < 1000 ? `${Math.round(place.distanceMeters / 10) * 10} m`
      : `${(place.distanceMeters / 1000).toLocaleString('es-MX', { maximumFractionDigits: 1 })} km`
    : undefined;
  return <ElementEntrance testID={presentation === 'list' && exit ? 'passenger-search-row-presence' : undefined}
    timing={animateEntry ? motionTimings.listEnter : undefined} distance={animateEntry ? motionDistances.listEnterY : 0}
    staggerIndex={animateEntry ? staggerIndex : undefined} enter={animateEntry} exit={exit}><Animated.View style={feedback.style}><Pressable
    testID={shortcut ? 'passenger-recent-shortcut' : undefined}
    accessibilityRole="button" accessibilityLabel={showSubtitle ? place.name+', '+subtitle : place.name}
    accessibilityHint={distance ? `A ${distance}` : undefined} onPress={onPress}
    onPressIn={feedback.onPressIn} onPressOut={feedback.onPressOut}
    style={({ pressed }) => [presentation === 'card' ? styles.recent : styles.listRow,
      presentation === 'card' ? presentationStyles.card : { backgroundColor: 'transparent', borderBottomColor: theme.roles.border },
      shortcut && [styles.recentShortcut, { borderTopColor: theme.roles.border }],
      rich && styles.richRecent, highlighted && { backgroundColor: theme.roles.positiveWash, borderBottomColor: 'transparent' },
      pressed && (shortcut ? { backgroundColor: theme.roles.positiveWash } : presentationStyles.pressed),
      pressed && presentation === 'card' && styles.pressedElevation]}>
    {shortcut ? <View style={[styles.recentShortcutIcon, { backgroundColor: theme.roles.positiveWash }]}>
      <VimaGlyph name="clock" color={theme.roles.positiveStrong} size={18} /></View>
      : place.id.startsWith('personal-') && place.category ? <Image source={landmarkArtwork(place.category)} accessible={false} style={{width:32,height:32}} />
      : <PlaceThumbnail place={place} resolveMedia={resolveMedia} size={rich ? 64 : 48} />}
    <View style={styles.fill}><VimaText variant="bodyMedium" numberOfLines={shortcut ? 1 : undefined}>{place.name}</VimaText>
      {shortcut && !disambiguate ? <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>Reciente</VimaText> : null}
      {showSubtitle && (!shortcut || disambiguate) ? <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}
        numberOfLines={rich || disambiguate || distance ? 2 : 1}>{subtitle}</VimaText> : null}</View>
    {distance ? <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>{distance}</VimaText> : null}
    <VimaGlyph name="chevron" color={theme.roles.controlMuted} />
  </Pressable></Animated.View></ElementEntrance>;
}
function SavedSlotEntry({ label, place, onChange, onRemove }: { label: string; place: Place | null;
  onChange: () => void; onRemove: () => void }) {
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  return <View style={[styles.savedEntry, presentation.card]}>
    <VimaText variant="bodyMedium">{label}</VimaText>
    <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }} numberOfLines={2}>{place ? `${place.name} · ${place.address}` : 'Sin configurar'}</VimaText>
    <View style={styles.row}><TextAction label={place ? 'Cambiar' : 'Configurar'} onPress={onChange} />
      {place ? <TextAction danger label="Eliminar" onPress={onRemove} /> : null}</View>
  </View>;
}
function QuickPlace({ label, icon, onPress, onLongPress, raised = false }: {
  label: string; icon: VimaGlyphName; onPress: () => void; onLongPress?:()=>void; raised?: boolean;
}) {
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  return <ElementEntrance style={[styles.quickItem, raised && styles.raisedQuickItem]}><Animated.View style={feedback.style}><Pressable
    accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onLongPress={onLongPress} accessibilityHint={onLongPress ? "Mantén pulsado para editar tus lugares" : undefined}
    onPressIn={feedback.onPressIn} onPressOut={feedback.onPressOut}
    style={({ pressed }) => [styles.quickPlace, { backgroundColor: pressed ? theme.roles.pressedSurface : theme.roles.elevatedSurface }]}>
    <VimaGlyph name={icon} color={icon === 'star' ? theme.roles.savedStar : icon === 'work' ? theme.roles.savedWork : theme.roles.positiveStrong} size={icon === 'star' ? 26 : 22} />
  </Pressable></Animated.View></ElementEntrance>;
}
function Metric({ icon, value, label, emphasis = false }: { icon: VimaGlyphName; value: string; label: string; emphasis?: boolean }) {
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  return <View style={[styles.metric, presentation.field, emphasis && { borderColor: theme.roles.positiveStrong,
    backgroundColor: theme.roles.positiveWash }]}><VimaGlyph name={icon} color={emphasis ? theme.roles.positiveStrong : theme.roles.control} />
    <ElementEntrance key={value} timing={motionTimings.state}><VimaText variant="bodyMedium" style={[styles.center,
      emphasis && { color: theme.roles.positiveStrong }]}>{value}</VimaText></ElementEntrance>
    <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>{label}</VimaText></View>;
}
function TextAction({ label, onPress, disabled, danger = false }: { label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  return <Animated.View style={feedback.style}><Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled }}
    onPressIn={disabled ? undefined : feedback.onPressIn} onPressOut={disabled ? undefined : feedback.onPressOut}
    onPress={() => { void semanticHaptics('buttonChip'); onPress(); }} style={({ pressed }) => [styles.textAction, pressed && !disabled && presentation.pressed]}>
    <VimaText variant="bodySmall" style={[styles.center, { color: danger ? theme.roles.danger
      : disabled ? theme.roles.disabledText : theme.roles.positiveStrong }]}>{label}</VimaText></Pressable></Animated.View>;
}

const [xs, sm, md, lg, base] = t.spacing.scalePx as [number, number, number, number, number];
const styles = StyleSheet.create({
  routeConfirmationContent: { gap: 8, paddingTop: 4 },
  fill: { flex: 1 }, center: { textAlign: 'center' },
  root: { flex: 1 },
  primarySurface: { flex: 1 },
  mapViewport: { marginHorizontal: passengerMapInset, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    overflow: 'hidden' },
  topChrome: { position: 'absolute', left: 16, right: 16, minHeight: 44, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', zIndex: 2 },
  themeToggle: { marginLeft: 'auto' },
  headerSide: { ...surfaces.control, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  floatingTitle: { position: 'absolute', alignSelf: 'center', height: confirmationPillHeight,
    paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', borderRadius: t.radii.pillPx,
    zIndex: 3, ...elevationStyle('level1', t.colors.carbon) },
  floatingTitleText: { fontFamily: interFamilies[600], fontSize: 16, fontWeight: '600',
    textAlign: 'center' },

  rideViewport: { marginHorizontal: 1, paddingBottom: 10, overflow: 'hidden', borderRadius: 24 },
  detachedSheet: { overflow: 'visible', backgroundColor: 'transparent', borderWidth: 0, boxShadow: [] },
  detachedPanelHeader: { paddingBottom: sm },
  detachedPanelBackground: { position: 'absolute', top: 0, left: 0, right: 0,
    borderTopLeftRadius: passengerPanelTopRadius,
    borderTopRightRadius: passengerPanelTopRadius, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  homeCardCrown: { position: 'absolute', top: homeCardCrownTop, left: homeCardInset, right: homeCardInset },
  homeCardCrownImage: { width: '100%', height: homeCardCrownHeight },
  // The crown reaches vertical sides at 50 dp and overlaps the body by 8 dp.
  homePanelBackground: { position: 'absolute', top: homeCardCrownTop + homeCardCrownHeight - panelGeometry.overlap,
    left: homeCardInset, right: homeCardInset, bottom: homeCardBottomGap,
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
    boxShadow: [
      { offsetX: 0, offsetY: 7, blurRadius: 14, color: 'rgba(12, 51, 55, 0.23)' },
      { offsetX: 0, offsetY: 2, blurRadius: 5, color: 'rgba(0, 0, 0, 0.14)' },
    ] },
  // Keep the floating gap inside the measured viewport so the first map can release its launch cover.
  homeViewport: { marginHorizontal: homeCardInset, paddingBottom: homeCardBottomGap,
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  homeHeader: { marginHorizontal: homeCardInset, gap: 0, paddingHorizontal: 14, paddingBottom: 4 },
  grab: { width: 84, height: 26, justifyContent: 'center', alignItems: 'center' },
  detachedPanelContent: { backgroundColor: 'transparent', borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0, overflow: 'hidden' },
  sheetHeader: { paddingHorizontal: base, alignItems: 'center', paddingTop: sm, paddingBottom: md, gap: sm },
  handle: { width: t.spacing.scalePx[7], height: t.spacing.scalePx[0], borderRadius: t.radii.pillPx },
  content: { paddingHorizontal: t.spacing.mobileHorizontalMarginPx, paddingBottom: base, gap: md },
  homeContent: { gap: sm, paddingBottom: sm },
  originField: { ...surfaces.field, minHeight: t.components.inputPrimary.heightPx, flexDirection: 'row', alignItems: 'center', gap: md,
    paddingHorizontal: md, paddingVertical: sm, ...elevationStyle('level1', t.colors.carbon) },
  row: { flexDirection: 'row', alignItems: 'center', gap: md },
  homeSearchFrame: { position: 'relative', alignSelf: 'stretch', height: homeSearchHeight },
  homeSearch: { width: '100%', height: homeSearchHeight, borderRadius: 24,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: sm, paddingHorizontal: md,
    ...elevationStyle('level1', t.colors.carbon) },
  homeSearchIconFrame: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  pressedElevation: { boxShadow: [] },
  quickRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 },
  quickItem: { width: homeShortcutSize, height: homeShortcutSize },
  raisedQuickItem: { top: -3 },
  quickPlace: { width: homeShortcutSize, height: homeShortcutSize, borderRadius: homeShortcutSize / 2,
    alignItems: 'center', justifyContent: 'center',
    ...passengerControlShadow },
  homeRecentHeader: { minHeight: 44, marginTop: 0 },
  homeRecentTitle: { flex: 1, fontFamily: interFamilies[700] },
  recentShortcut: { minHeight: 48, paddingVertical: 2, paddingHorizontal: 0, borderRadius: 0,
    backgroundColor: 'transparent', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0 },
  recentShortcutIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  savedEntry: { ...surfaces.card, gap: sm, padding: md, ...elevationStyle('level1', t.colors.carbon) },
  recentHeader: { flexDirection: 'row', alignItems: 'center', marginTop: xs },
  recent: { ...surfaces.card, minHeight: t.components.buttonPrimary.heightPx + sm, flexDirection: 'row', alignItems: 'center', gap: md,
    paddingVertical: sm, paddingHorizontal: md, ...elevationStyle('level1', t.colors.carbon) },
  searchResults: { gap: 0 },
  listRow: { minHeight: 56, borderBottomWidth: t.borders.standardWidthPx,
    borderRadius: t.radii.smallPx, flexDirection: 'row', alignItems: 'center',
    gap: sm, paddingHorizontal: sm, paddingVertical: xs },
  richRecent: { minHeight: 72, paddingVertical: xs },
  recentIcon: { width: t.spacing.scalePx[7], height: t.spacing.scalePx[7], alignItems: 'center', justifyContent: 'center',
    borderRadius: t.radii.smallPx },
  pinBox: { width: t.components.iconSizesPx[1], height: t.components.iconSizesPx[1], alignItems: 'center', justifyContent: 'center' },
  pinShape: { width: t.components.iconSizesPx[0], height: t.components.iconSizesPx[0], borderRadius: t.radii.pillPx,
    borderBottomRightRadius: t.radii.smallPx / 2, transform: [{ rotate: '45deg' }] },
  pinCore: { position: 'absolute', width: xs, height: xs, borderRadius: t.radii.pillPx, top: sm, left: sm },
  addressFrame: { position: 'relative' },
  addressHalo: { ...StyleSheet.absoluteFill, borderRadius: t.radii.cardPx,
    opacity: 0.18 },
  addressSurface: { borderRadius: t.radii.cardPx,
    borderWidth: t.borders.standardWidthPx },
  addressInterior: { borderRadius: t.radii.cardPx, overflow: 'hidden' },
  addressDivider: { height: t.borders.standardWidthPx, marginHorizontal: md },
  embeddedAddressField: { minHeight: 46, paddingVertical: sm, borderWidth: 0,
    borderRadius: 0, backgroundColor: 'transparent', boxShadow: [] },
  address: { minHeight: t.components.inputPrimary.heightPx, flexDirection: 'row', alignItems: 'center', gap: md, paddingVertical: md, paddingHorizontal: md },
  metrics: { flexDirection: 'row', alignItems: 'stretch', gap: xs },
  metric: { ...surfaces.field, flex: 1, justifyContent: 'center', alignItems: 'center', gap: xs, paddingHorizontal: xs, paddingVertical: md,
    ...elevationStyle('level1', t.colors.carbon) },
  metricEmphasis: {},
  priceValue: { ...textStyle({ variant: 'h3' }) },
  paymentRow: { minHeight: t.components.inputPrimary.heightPx, flexDirection: 'row', alignItems: 'center', gap: md,
    paddingHorizontal: md, paddingVertical: sm, borderRadius: t.radii.fieldPx,
    ...elevationStyle('level1', t.colors.carbon) },
  paymentIcon: { width: 32, height: 32, borderRadius: t.radii.smallPx, alignItems: 'center', justifyContent: 'center' },
  searchField: { alignSelf: 'stretch', height: t.components.inputPrimary.heightPx, borderWidth: StyleSheet.hairlineWidth, borderRadius: t.radii.pillPx,
    paddingHorizontal: md, flexDirection: 'row', alignItems: 'center', gap: sm, ...elevationStyle('level1', t.colors.carbon) },
  searchInput: { ...textStyle({ variant: 'body', weight: 400 }), flex: 1, height: t.components.inputPrimary.heightPx },
  contributionInput: { ...surfaces.field, ...textStyle({ variant: 'body', weight: 400 }), height: t.components.inputPrimary.heightPx,
    paddingHorizontal: md },
  searchSkeleton: { ...surfaces.field, height: t.components.buttonPrimary.heightPx, justifyContent: 'center', gap: sm, paddingHorizontal: md },
  emptyIcon: { width: 64, height: 64, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: t.radii.pillPx, marginTop: lg },
  successIcon: { width: 64, height: 64, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: t.radii.pillPx, marginTop: lg },
  matchingActions: { flexDirection: 'row', alignItems: 'center', gap: sm },
  matchingCopy: { gap: md },
  matchingTitle: { textAlign: 'center', alignSelf: 'center', maxWidth: '88%' },
  textAction: { minHeight: 44, paddingVertical: sm, paddingHorizontal: xs, justifyContent: 'center', borderRadius: t.radii.smallPx },
  link: {}, dangerText: {},
  notice: { marginHorizontal: base, marginBottom: sm },
  driverCard: { ...surfaces.card, gap: md, padding: md },
  avatar: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: t.radii.pillPx },
  rating: { flexDirection: 'row', alignItems: 'center', gap: xs },
  pin: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 4, gap: xs, borderRadius: t.radii.fieldPx },
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: md },
  vehicleImage: { width: 88, height: 72, borderRadius: t.radii.fieldPx, alignItems: 'center', justifyContent: 'center', padding: sm },
  mapStatus: { ...surfaces.floating, position: 'absolute', top: lg, alignSelf: 'center', padding: md,
    flexDirection: 'row', alignItems: 'center', gap: sm, borderRadius: t.radii.pillPx },
  mapControls: { position: 'absolute', right: t.spacing.mobileHorizontalMarginPx },
});
