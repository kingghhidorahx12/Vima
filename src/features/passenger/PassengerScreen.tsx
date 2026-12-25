import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, Image, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View, type ImageSourcePropType } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { VimaMapRef } from '../../map/VimaMap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { VimaGlyph, type VimaGlyphName } from '../../design/components/VimaGlyph';
import { VimaButton } from '../../design/components/VimaButton';
import { createRideSheetInteraction } from '../../design/components/VimaRideSheet';
import { rideSheetGeometry, type SheetSnap } from '../../design/components/rideSheetGeometry';
import { VimaText } from '../../design/primitives';
import { textStyle, interFamilies } from '../../design/typography';
import { visualTokens as t } from '../../design/tokens';
import { passengerSurfaces as surfaces, usePassengerPresentation } from '../../design/presentation';
import { useVimaTheme } from '../../design/themes';
import { elevationStyle } from '../../design/themes/light';
import { semanticHaptics } from '../../motion/haptics';
import { SearchInputGlow, SearchPulse, useSearchCycle, useSearchFocusBorder } from '../../motion/SearchPulse';
import { VimaLaunchSurface } from '../../motion/VimaLaunchSurface';
import { motionDistances, motionTimings } from '../../motion/timing';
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
import { normalizeCoordinate, type Coordinate } from '../../map/models';
import { defaultTrafficLayers, displayKeyAvailable, type TrafficLayerPreferences } from '../../map/traffic';
import { mapLayerStorage } from '../../services/storage/mapLayers';
import { MapControls, LocationCTA, CenteredToast } from './MapControls';
import { MapCompass } from './MapCompass';
import { VimaThemeToggle } from '../../design/components/VimaThemeToggle';
import { locationCtaHeight, mapControlSize } from './mapCameraFootprint';
import { useLocationVisibility } from '../../map/useLocationVisibility';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { PassengerScenePresence } from '../../motion/PassengerScenePresence';
import { usePressFeedback } from '../../motion/usePressFeedback';
import { PlaceThumbnail } from './PlaceThumbnail';
import { mapPersonality } from '../../motion/mapPersonality';
import { IncidentCard } from './IncidentCard';
import type { IncidentDetails } from '../../map/incidentDetails';
import { SearchEntranceRegistry } from './searchEntrance';
import { DestinationSummary, JourneyClosure, JourneyStatus } from './PassengerJourneySummary';

export interface PassengerBoundaries {
  readonly account?: () => void;
  readonly communicationAvailable?: boolean;
  readonly renderRestoration?: (state: { ready: boolean; error?: Error; retry: () => void }) => ReactNode;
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
}

const confirmationPillTop = 12;
const confirmationPillHeight = 40;
const homeSearchHeight = 58;
const passengerPanelTopRadius = 40;

export function PassengerScreen({ gateway, mapConfig, boundaries, inset = true }: PassengerScreenProps) {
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
  const [topChromeHeight, setTopChromeHeight] = useState(0);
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
  const [homePanNeedsRecenter, setHomePanNeedsRecenter] = useState(false);
  const [mapBearing, setMapBearing] = useState(0);
  const [northRequest, setNorthRequest] = useState<number>();
  const [mapLayers, setMapLayers] = useState<TrafficLayerPreferences>(defaultTrafficLayers);
  const [layersOpen, setLayersOpen] = useState(false);
  const [incident, setIncident] = useState<IncidentDetails | null>(null);
  const [recenter, setRecenter] = useState<{ coordinate: Coordinate; sequence: number }>();
  const [routeFitRequestId, setRouteFitRequestId] = useState<number>();
  const [routeRecenterRequest, setRouteRecenterRequest] = useState<number>();
  const routeFitSerial = useRef(0);
  const [recentering, setRecentering] = useState(false);
  const [centered, setCentered] = useState(false);
  const pendingCenter = useRef<Coordinate | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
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
  const [selectedCoordinate, setSelectedCoordinate] = useState<Coordinate | null>(null);
  const [contributionName, setContributionName] = useState('');
  const [contributionReference, setContributionReference] = useState('');
  const [contributedPlace, setContributedPlace] = useState<Place | null>(null);
  const [homePanel, setHomePanel] = useState<'home' | 'saved' | 'favorites' | 'recents'>('home');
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
  const lifecycleTitle = flow.trip?.requestState === 'ARRIVED_PICKUP' ? 'Tu conductor llegó' : flow.trip?.requestState === 'IN_PROGRESS' ? 'Viaje en curso' : flow.trip?.requestState === 'PAYMENT_PENDING' ? 'Pago pendiente' : flow.phase === 'completed' ? 'Viaje completado' : 'Tu conductor va en camino';
  const assignment = (flow.phase === 'assigned' || flow.phase === 'completed') ? flow.trip?.assignment : undefined;
  const homeNormal = flow.phase === 'home' && flow.field === null && flow.destination === null;
  const navVisible = homeNormal;
  const navHeight = navVisible ? bottomNavigationHeight(bottomInset) : 0;
  const routingOnMap = !!gateway.routeComparison;
  const draftKey = routingOnMap ? JSON.stringify([flow.origin?.coordinate, flow.destination?.coordinate, flow.draftRevision]) : `${flow.origin?.id ?? ''}:${flow.destination?.id ?? ''}:${flow.quote?.pricing ? flow.quoteGroupId ?? flow.quote.id : ''}`;
  const reviewing = (flow.phase === 'confirm' && reviewedDraft !== draftKey) || (flow.phase === 'home' && !!flow.destination);
  const scene = flow.field ? 'search' : reviewing ? 'reviewing' : flow.phase === 'home' ? 'home'
    : flow.phase === 'confirm' || flow.phase === 'requesting' ? flow.phase : matching ? 'matching' : flow.phase;
  const compactConfirmation = routingOnMap && !reviewing && !flow.field && (flow.phase === 'confirm' || flow.phase === 'requesting');
  const reviewLocationsOnly = routingOnMap && reviewing && !flow.field;
  const mapRouteSelection = compactConfirmation && flow.phase === 'confirm' && flow.quote?.pricing?.status === 'priced'
    ? { options: flow.routeChoices, selected: flow.quote.id, disabled: !flow.canChooseRoute, choose: flow.chooseRoute } : undefined;
  const compareRoutes = !!mapRouteSelection && mapRouteSelection.options.length > 1;
  const selectedRouteIndex = mapRouteSelection?.options.findIndex(option => option.id === mapRouteSelection.selected) ?? 0;
  const confirmationPillVisible = flow.phase === 'confirm' && !reviewing && flow.field === null;
  const topOcclusion = topFrameShift + Math.max(matching ? 0 : Math.max(chromeBottom, topChromeHeight),
    confirmationPillVisible ? confirmationPillTop + confirmationPillHeight : 0) + 12;
  const sheetFrameHeight = Math.max(0, height - topFrameShift);
  const homeFloatingSearch = homeNormal && homePanel === 'home' && !reviewing;
  const destinationSearchFloating = flow.field === 'destination' && searchAction === 'results';
  const detachedPanel = homeFloatingSearch || destinationSearchFloating;
  const roundedPassengerSheet = flow.phase === 'home' || flow.field !== null ||
    flow.phase === 'confirm' || flow.phase === 'requesting';
  // Home, a live Search field and matching are mutually exclusive. One clock
  // follows the active surface and stops when none is visible.
  const searchCycle = useSearchCycle(focused && (homeFloatingSearch ||
    !!flow.field && searchAction === 'results' || matching && pulseVisible));
  const searchBorder = useSearchFocusBorder(searchFocused);
  const homeRecentLimit = 3;
  const pickingMap = searchAction === 'map' || searchAction === 'contribute-map';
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
  const interaction = useMemo(() => {
    if (sheetFrameHeight <= 0) return undefined;
    if (homeFloatingSearch) {
      const panelHeight = sheetFrameHeight * 0.50;
      const targetOffset = sheetFrameHeight - panelHeight;
      return createRideSheetInteraction(sheetFrameHeight, targetOffset, [targetOffset]);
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
    if (flow.field || !naturalHeight) return createRideSheetInteraction(sheetFrameHeight, base.targetOffset, [base.targetOffset]);
    // Content determines the single valid rest position while preserving the current drag range.
    const maximum = flow.phase === 'home' && !reviewing ? sheetFrameHeight * 0.60 : sheetFrameHeight * t.components.bottomSheetSnapPointsPercent[2]! / 100;
    const visibleHeight = Math.min(maximum, Math.max(sheetFrameHeight * t.components.bottomSheetSnapPointsPercent[0]! / 100, naturalHeight));
    const targetOffset = sheetFrameHeight - visibleHeight;
    return createRideSheetInteraction(sheetFrameHeight, targetOffset, [targetOffset]);
  }, [sheetFrameHeight, snap, flow.field, flow.phase, reviewing, naturalHeight, homeFloatingSearch,
    compactConfirmation, contentMeasure?.key, headerMeasure?.key, measureKey]);
  const measuredForCurrentGeneration = headerMeasure?.key === measureKey && contentMeasure?.key === measureKey &&
    viewportMeasure?.key === measureKey;
  const actualSheetHeight = measuredForCurrentGeneration ? viewportMeasure.height + headerHeight : undefined;
  const settledSheetHeight = measuredForCurrentGeneration && naturalHeight && interaction && actualSheetHeight !== undefined &&
    Math.abs(actualSheetHeight - (sheetFrameHeight - interaction.targetOffset)) < 1 ? actualSheetHeight : undefined;
  // Layout can reach its final size before the sheet's translate finishes.
  // Route commands wait for the real visible footprint to reach that size. An
  // identical next-phase height needs no new native callback (or camera command).
  // Home layout/scroll and sheet timing stay unchanged.
  const routeSheetSettled = settledSheetHeight !== undefined && visibleSheetHeight !== undefined &&
    Math.abs(visibleSheetHeight - settledSheetHeight) < 1;
  const routeViewportActive = !flow.field && (reviewing || flow.phase === 'confirm' || flow.phase === 'requesting' || matching);
  const routeCanRecenter = useMemo(() => routeViewportActive && (reviewLocationsOnly
    ? !!locationFitCandidate(flow.origin, flow.destination)
    : !reviewing && !!routeFitCandidate(flow.quote, flow.origin, flow.destination)),
    [routeViewportActive, reviewLocationsOnly, reviewing, flow.quote, flow.origin, flow.destination]);
  const routeFit = usePassengerRouteFit({ quote: flow.quote, origin: flow.origin, destination: flow.destination,
    comparison: compareRoutes ? flow.routeChoices : undefined, locationsOnly: reviewLocationsOnly,
    reviewing, confirming: (flow.phase === 'confirm' || flow.phase === 'requesting') && !reviewing,
    matching, phase: flow.phase, searchActive: flow.field !== null, userControlled: mapUserControlled,
    recenterRequest: routeRecenterRequest, viewport: { width: mapWidth, height, topOcclusion },
    ready: routeSheetSettled && mapReady && !mapFailed && focused && mapWidth > 0 && mapLayoutNavHeight === navHeight &&
      height - (settledSheetHeight ?? height) > topOcclusion,
    measuredSheetHeight: settledSheetHeight, confirmationRequest: routeFitRequestId });
  // The sheet reports its actual visible footprint, including Home's in-panel search.
  // Before that measurement arrives, the interaction yields the same top edge.
  const usefulHeight = visibleSheetHeight === undefined
    ? Math.max(0, height - (interaction ? (interaction.height ?? sheetFrameHeight) - interaction.targetOffset : 0))
    : Math.max(0, height - visibleSheetHeight);
  const bottomFootprint = Math.max(0, height - usefulHeight);
  const controlClearance = 40 * 2 + mapControlSize + t.spacing.scalePx[1]! * 3;
  const controlsFit = homeFloatingSearch ? usefulHeight - topOcclusion >= controlClearance
    : (interaction?.targetOffset ?? sheetFrameHeight) > 130;
  const locationFits = homeFloatingSearch ? usefulHeight - topOcclusion >= locationCtaHeight + t.spacing.scalePx[1]!
    : usefulHeight - topFrameShift > 130;
  const locationVisibility = useLocationVisibility(nativeMap, flow.currentLocation?.coordinate, mapWidth, usefulHeight,
    mapReady && focused, topFrameShift + chromeBottom);
  const locationCtaVisible = mapReady && locationFits &&
    (routeCanRecenter ? mapUserControlled : locationVisibility.outside || centered ||
      homeFloatingSearch && homePanNeedsRecenter && !!flow.currentLocation);
  const reviewRecenterVisible = reviewLocationsOnly && routeCanRecenter && locationCtaVisible;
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
  const openField = (target: 'origin' | 'destination') => {
    setRouteFitRequestId(undefined);
    setIncident(null); setMapUserControlled(false); setHomePanNeedsRecenter(false);
    setSearchAction('results'); setSelectedCoordinate(null); flow.openField(target);
  };
  const openSearch = (query = '') => { dismissKeyboard(); openField('destination'); flow.setSearch(query); };
  const sheetTitle = flow.field ? pickingMap ? 'Elegir en el mapa' : searchAction === 'contribute-form' ? 'Agregar lugar' :
    searchAction === 'contribute-done' ? '' : flow.field === 'origin' ? '¿Desde dónde?' : '¿A dónde vamos?'
    : assignment ? (flow.trip?.requestState && flow.trip.requestState !== 'ASSIGNED' ? lifecycleTitle : `Llegará en ${assignment.etaMinutes} min`) : homePanel === 'saved' ? 'Lugares guardados'
      : homePanel === 'favorites' ? 'Favoritos' : homePanel === 'recents' ? 'Viajes recientes' : '';
  const blocked = flow.pending || flow.connection !== 'online';
  const searchField = <View style={styles.searchFieldFrame}><SearchInputGlow cycle={searchCycle} focused={searchFocused} />
    <Animated.View testID="passenger-search-field" style={[styles.searchField, presentation.card,
      { borderColor: theme.roles.positive }, searchBorder]}><SmallPin color={theme.roles.danger} />
      <TextInput ref={input} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} autoFocus
        onTouchStart={(event) => event.stopPropagation()} accessibilityLabel={sheetTitle} placeholder="Buscar un lugar o dirección"
        value={flow.search} onChangeText={flow.setSearch} onSubmitEditing={() => { dismissKeyboard(); void flow.submitSearch(); }}
        returnKeyType="search" style={[styles.searchInput, { color: theme.roles.textPrimary }]} placeholderTextColor={theme.roles.disabledText} />
      {flow.loadingPlaces ? <ActivityIndicator size="small" color={theme.roles.location} /> : null}</Animated.View></View>;
  const addressFields = <View testID="passenger-address-frame" style={styles.addressFrame}>
    <View testID="passenger-address-halo" pointerEvents="none" style={[styles.addressHalo,
      { backgroundColor: theme.roles.positiveWash, boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 16,
        spreadDistance: 4, color: theme.roles.positive }] }]} />
    <View testID="passenger-address-panel" style={[styles.addressSurface,
      { backgroundColor: theme.roles.elevatedSurface, borderColor: theme.roles.positive }]}>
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
  const header = <View ref={headerNode} testID="passenger-sheet-header" onTouchStart={dismissKeyboard}
    onLayout={(event) => { if (currentMeasureKey.current === measureKey) setHeaderMeasure({ key: measureKey, height: event.nativeEvent.layout.height }); }}>
    <View testID="passenger-panel-header" style={[styles.sheetHeader, detachedPanel && styles.detachedPanelHeader]}>
      {detachedPanel ? <View testID="passenger-panel-background" pointerEvents="none"
        style={[styles.detachedPanelBackground, { height: sheetFrameHeight, backgroundColor: theme.roles.surface }]} /> : null}
      <View style={[styles.handle, { backgroundColor: theme.roles.handle }]} />
      {homeFloatingSearch ? <Animated.View testID="passenger-home-search-frame"
        style={[styles.homeSearchFrame, homeSearchPress.style]}>
        <SearchInputGlow cycle={searchCycle} home /><Pressable testID="passenger-home-search"
        onPressIn={homeSearchPress.onPressIn} onPressOut={homeSearchPress.onPressOut}
        onPress={() => openSearch()} accessibilityRole="button" accessibilityLabel="¿A dónde vamos?"
        style={({ pressed }) => [styles.homeSearch, presentation.card, pressed && presentation.pressed,
          pressed && styles.pressedElevation, { borderColor: pressed ? theme.roles.positiveStrong : theme.roles.positive }]}>
        <View testID="passenger-home-search-icon-frame" style={styles.homeSearchIconFrame}>
          <VimaGlyph name="search" color={theme.roles.control} size={21} />
        </View>
        <VimaText variant="bodyMedium" style={styles.searchPrompt}>¿A dónde vamos?</VimaText>
      </Pressable></Animated.View> : null}
      {destinationSearchFloating ? searchField : null}
      {destinationSearchFloating ? null
        : sheetTitle ? <VimaText variant={flow.phase === 'home' || assignment ? 'h3' : 'bodyMedium'} style={[styles.center,
          !!assignment && { color: theme.roles.positiveStrong }]}
        accessibilityRole="header">{sheetTitle}</VimaText> : null}
    </View>
  </View>;
  const edit = async () => { dismissKeyboard(); if (await flow.edit()) setReviewedDraft(undefined); };
  const schedule = async () => {
    if (!boundaries.schedule) return;
    dismissKeyboard();
    const draft = await flow.schedule();
    if (draft) { setReviewedDraft(undefined); boundaries.schedule(draft); }
  };
  const openSavedPicker = (target: 'home' | 'work' | 'favorite') => {
    dismissKeyboard(); setRouteFitRequestId(undefined); setIncident(null);
    setMapUserControlled(false); setHomePanNeedsRecenter(false);
    setSearchAction('results'); setSelectedCoordinate(null); flow.openSavedPicker(target);
  };
  const toggleMapLayer = (layer: keyof TrafficLayerPreferences) => {
    const next = { ...mapLayers, [layer]: !mapLayers[layer] };
    if (layer === 'incidents') setIncident(null);
    setMapLayers(next);
    void mapLayerStorage.write(next);
  };
  const recenterMap = () => {
    if (routeCanRecenter) {
      pendingCenter.current = null; setRecentering(false); setCentered(false); setRecenter(undefined);
      setMapUserControlled(false); setRouteRecenterRequest(value => (value ?? 0) + 1);
      return;
    }
    if (!flow.currentLocation) return;
    pendingCenter.current = flow.currentLocation.coordinate; setRecentering(true); setCentered(false);
    setRecenter((previous) => ({ coordinate: flow.currentLocation!.coordinate, sequence: (previous?.sequence ?? 0) + 1 }));
  };
  const choosePlace = (place: Place | PlaceSuggestion, target?: 'origin' | 'destination') => {
    setRouteFitRequestId(undefined);
    void semanticHaptics('buttonChip');
    if (!flow.field && homePanel !== 'home') setHomePanel('home');
    dismissKeyboard(); setMapUserControlled(false); setHomePanNeedsRecenter(false);
    setSearchAction('results'); void flow.choosePlace(place, target);
  };
  const confirmMapSelection = () => {
    if (!selectedCoordinate) return;
    setSearchAction('results'); setMapUserControlled(false);
    void flow.chooseMapCoordinate(selectedCoordinate, flow.field ?? 'destination');
  };
  const submitContribution = async () => {
    if (!selectedCoordinate || !contributionName.trim()) return;
    const place = await flow.contributePlace({ name: contributionName.trim(), coordinate: selectedCoordinate,
      ...(contributionReference.trim() ? { reference: contributionReference.trim() } : {}) });
    if (place) { setContributedPlace(place); setSearchAction('contribute-done'); }
  };
  const goHome = () => {
    setRouteFitRequestId(undefined); dismissKeyboard(); setIncident(null); setLayersOpen(false);
    setSearchAction('results'); setSelectedCoordinate(null);
    if (!flow.returnHome()) return;
    setHomePanel('home'); setReviewedDraft(undefined);
    setMapUserControlled(false); setHomePanNeedsRecenter(false);
  };
  const goBack = () => {
    setRouteFitRequestId(undefined);
    dismissKeyboard();
    if (incident) { setIncident(null); return; }
    if (layersOpen) { setLayersOpen(false); return; }
    if (flow.field) { setSearchAction('results'); setSelectedCoordinate(null); flow.closeField(); return; }
    if (homePanel !== 'home') { setHomePanel('home'); return; }
    if (!flow.returnHome()) return;
    setReviewedDraft(undefined); setMapUserControlled(false); setHomePanNeedsRecenter(false);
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
    style={[styles.fill, detachedPanel && styles.detachedPanelContent]}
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
        !navVisible && { paddingBottom: base + bottomInset }]}
        onLayout={(event) => { if (currentMeasureKey.current === measureKey) setContentMeasure({ key: measureKey, height: event.nativeEvent.layout.height }); }}>
      {flow.field && pickingMap ? <>
        <VimaText variant="bodySmall" style={styles.center}>Toca el mapa para elegir la ubicación</VimaText>
        <VimaButton label={searchAction === 'map' ? 'Confirmar ubicación' : 'Continuar'}
          disabled={!selectedCoordinate} onPress={() => { if (searchAction === 'map') confirmMapSelection();
            else setSearchAction('contribute-form'); }} />
        <TextAction label="Cancelar" onPress={() => { setSearchAction('results'); setSelectedCoordinate(null); }} />
      </> : flow.field && searchAction === 'contribute-form' ? <>
        <VimaText variant="bodySmall">Nombre del lugar *</VimaText>
        <TextInput accessibilityLabel="Nombre del lugar" value={contributionName} onChangeText={setContributionName}
          style={[styles.contributionInput, presentation.field, { color: theme.roles.textPrimary }]} maxLength={120} />
        <VimaText variant="bodySmall">Referencia (opcional)</VimaText>
        <TextInput accessibilityLabel="Referencia" value={contributionReference} onChangeText={setContributionReference}
          style={[styles.contributionInput, presentation.field, { color: theme.roles.textPrimary }]} maxLength={240} />
        <VimaText variant="caption" style={[styles.center, { color: theme.roles.textSecondary }]}>Este lugar quedará pendiente de validación pública.</VimaText>
        <VimaButton label="Guardar" disabled={!contributionName.trim() || flow.pending}
          onPress={() => { void submitContribution(); }} />
      </> : flow.field && searchAction === 'contribute-done' ? <>
        <View style={[styles.successIcon, { backgroundColor: theme.roles.positiveWash }]}><VimaGlyph name="check" color={theme.roles.positiveStrong} /></View>
        <VimaText variant="h3" style={styles.center}>Lugar agregado</VimaText>
        <VimaText variant="bodySmall" style={styles.center}>Ya puedes usar este lugar como destino.</VimaText>
        <VimaButton label="Usar ahora" disabled={!contributedPlace} onPress={() => { if (contributedPlace) choosePlace(contributedPlace); }} />
        <VimaButton secondary label="Agregar otro lugar" onPress={() => {
          setContributedPlace(null); setSelectedCoordinate(null); setContributionName(''); setContributionReference('');
          setSearchAction('contribute-map');
        }} />
      </> : flow.field ? <>
        {!destinationSearchFloating ? searchField : null}
        {flow.savedPicker === 'home' || flow.savedPicker === 'work' ? <>
          <VimaButton secondary label="Usar mi ubicación actual" disabled={flow.locationLoading ||
            !flow.canUseCurrentLocation || flow.pending} onPress={() => { void flow.useCurrentLocationForSavedSlot(); }} />
          {flow.locationLoading ? <VimaText variant="caption" style={[styles.center, { color: theme.roles.textSecondary }]}>Obteniendo tu ubicación...</VimaText> :
            !flow.canUseCurrentLocation ? <VimaText variant="caption" style={[styles.center, { color: theme.roles.textSecondary }]}>Ubicación no disponible. Busca o elige en el mapa.</VimaText> : null}
        </> : null}
        {flow.search.trim() ? <>
          {flow.places.length ? <View testID="passenger-search-results" style={styles.searchResults}>
            {searchEntries.map(({ place, identity, entranceIndex }, index) => <PlaceRow highlighted={index === 0} key={identity} place={place} presentation="list"
              animateEntry={entranceIndex !== undefined && entranceIndex < 5} staggerIndex={entranceIndex} exit
              resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place)} />)}
          </View> : null}
          {flow.loadingPlaces && !flow.places.length ? <View accessible accessibilityLabel="Buscando lugares" style={[styles.searchSkeleton, presentation.field]}>
            <View style={[styles.skeletonLine, { backgroundColor: theme.roles.disabledSurface }]} />
            <View style={[styles.skeletonLineShort, { backgroundColor: theme.roles.disabledSurface }]} />
          </View> : null}
          {flow.settledQuery && !flow.places.length && !flow.error ? <>
            <View style={[styles.emptyIcon, { backgroundColor: theme.roles.locationWash }]}><VimaGlyph name="search" color={theme.roles.locationStrong} /></View>
            <VimaText variant="h3" style={styles.center}>No encontramos resultados</VimaText>
            <VimaButton secondary label="Elegir en el mapa" onPress={() => {
              setSelectedCoordinate(null); setSearchAction('map');
            }} />
            <VimaButton label="Agregar lugar" onPress={() => {
              setSelectedCoordinate(null); setContributionName(flow.search.trim()); setContributionReference('');
              setSearchAction('contribute-map');
            }} />
          </> : null}
        </> : <>
          {flow.favorites.length ? <><VimaText variant="bodyMedium" accessibilityRole="header" style={styles.center}>Favoritos</VimaText>
            {flow.favorites.map(place => <PlaceRow key={place.id} place={place} presentation="list" resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place)} />)}</> : null}
          {flow.recents.length ? <><VimaText variant="bodyMedium" accessibilityRole="header" style={styles.center}>Recientes</VimaText>
            {flow.recents.map(place => <PlaceRow key={place.id} place={place} presentation="list" resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place)} />)}</> : null}
          {flow.popular.length ? <><VimaText variant="bodyMedium" accessibilityRole="header" style={styles.center}>Populares en tu zona</VimaText>
            {flow.popular.map(place => <PlaceRow key={place.id} place={place} presentation="list" resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place)} />)}</> : null}
        </>}
      </> : reviewing ? <>
        {addressFields}
        {!reviewLocationsOnly && flow.loadingQuote ? <ActivityIndicator accessibilityLabel="Calculando ruta y tarifa" color={theme.roles.positiveStrong} /> : null}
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
          disabled={!validDraft(flow.origin, flow.destination) || !routingOnMap && flow.phase !== 'home' && (!flow.quote || flow.loadingQuote)} onPress={() => {
            setMapUserControlled(false); setReviewedDraft(draftKey);
            setRouteFitRequestId(++routeFitSerial.current);
            void flow.confirmLocations();
            if (flow.phase === 'home' && flow.destination) flow.choosePlace(flow.destination, 'destination');
          }} />
      </> : flow.phase === 'home' && homePanel === 'saved' ? <>
        <TextAction label="Volver" onPress={() => setHomePanel('home')} />
        <SavedSlotEntry label="Casa" place={flow.savedSlots.home} onChange={() => openSavedPicker('home')}
          onRemove={() => { void flow.removeSavedSlot('home'); }} />
        <SavedSlotEntry label="Trabajo" place={flow.savedSlots.work} onChange={() => openSavedPicker('work')}
          onRemove={() => { void flow.removeSavedSlot('work'); }} />
        <VimaText variant="bodyMedium" accessibilityRole="header" style={styles.center}>Favoritos</VimaText>
        {flow.favorites.map(place => <View key={place.id}>
          <PlaceRow place={place} resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place, 'destination')} />
          <TextAction danger label={`Eliminar ${place.name}`} onPress={() => { void flow.removeFavorite(place.canonicalId ?? place.id); }} />
        </View>)}
        <VimaButton secondary label="Agregar favorito" onPress={() => openSavedPicker('favorite')} />
      </> : flow.phase === 'home' && homePanel === 'favorites' ? <>
        <TextAction label="Volver" onPress={() => setHomePanel('home')} />
        {flow.favorites.map(place => <View key={place.id}>
          <PlaceRow place={place} resolveMedia={gateway.resolvePlaceMedia} onPress={() => choosePlace(place, 'destination')} />
          <TextAction danger label={`Eliminar ${place.name}`} onPress={() => { void flow.removeFavorite(place.canonicalId ?? place.id); }} />
        </View>)}
        <VimaButton secondary label="Agregar favorito" onPress={() => openSavedPicker('favorite')} />
      </> : flow.phase === 'home' && homePanel === 'recents' ? <>
        <TextAction label="Volver" onPress={() => setHomePanel('home')} />
        {flow.recents.map(place => <PlaceRow key={place.id} place={place} rich presentation="list" resolveMedia={gateway.resolvePlaceMedia}
          onPress={() => choosePlace(place, 'destination')} />)}
      </> : flow.phase === 'home' ? <>
        <HomeSectionHeading title="Lugares guardados" onOpen={() => { setHomePanNeedsRecenter(false); setHomePanel('saved'); }} />
        <View testID="passenger-saved-place-buttons" style={styles.quickRow}>
          <QuickPlace label="Casa" icon="home" tone="home"
            onPress={() => flow.savedSlots.home ? choosePlace(flow.savedSlots.home, 'destination') : openSavedPicker('home')} />
          <QuickPlace label="Trabajo" icon="work" tone="work"
            onPress={() => flow.savedSlots.work ? choosePlace(flow.savedSlots.work, 'destination') : openSavedPicker('work')} />
          <QuickPlace label="Favoritos" icon="favorite" tone="favorite" onPress={() => { setHomePanNeedsRecenter(false); setHomePanel('favorites'); }} />
        </View>
        <HomeSectionHeading title="Viajes recientes" onOpen={() => { setHomePanNeedsRecenter(false); setHomePanel('recents'); }} />
        {flow.recents.slice(0, homeRecentLimit).map((place) => <PlaceRow key={place.id} place={place} rich presentation="list" resolveMedia={gateway.resolvePlaceMedia}
          onPress={() => choosePlace(place, 'destination')} />)}
        {!flow.recents.length ? <VimaText variant="bodySmall" style={[styles.center, { color: theme.roles.textSecondary }]}>Tus destinos confirmados aparecerán aquí.</VimaText> : null}
      </> : compactConfirmation ? <>
        {flow.loadingQuote ? <ActivityIndicator accessibilityLabel="Calculando ruta y tarifa" color={theme.roles.positiveStrong} /> : null}
        {flow.quote ? <RouteSelectionSummary key={flow.quote.id} quote={flow.quote} index={Math.max(0, selectedRouteIndex)} count={mapRouteSelection?.options.length ?? 0}
          disabled={!flow.canChooseRoute} onNext={() => {
            if (!mapRouteSelection?.options.length) return;
            const next = mapRouteSelection.options[(selectedRouteIndex + 1) % mapRouteSelection.options.length];
            if (next) flow.chooseRoute(next.id);
          }} /> : null}
        <VimaButton label="Solicitar viaje" onPress={() => { void flow.submit(); }} haptic="requestRide"
          loading={flow.phase === 'requesting'} disabled={!flow.canSubmit} />
      </> : flow.phase === 'confirm' || flow.phase === 'requesting' ? <>
        {addressFields}
        {flow.destination ? <DestinationSummary place={flow.destination} resolveMedia={gateway.resolvePlaceMedia} /> : null}
        {flow.loadingQuote ? <ActivityIndicator accessibilityLabel="Calculando ruta y tarifa" color={theme.roles.positiveStrong} /> : null}
        {flow.quote ? <>
          <View style={styles.metrics}>
            <Metric icon="car" value={`${flow.quote.durationMinutes} min`} label="Duración" />
            <Metric icon="route" value={`${flow.quote.distanceKm} km`} label="Distancia" />
            <Metric icon="payment" value={quotePrice ? money(quotePrice.amount, quotePrice.currency) : 'Precio no disponible'}
              label={quotePrice ? 'Precio estimado' : 'Sin tarifa'} emphasis={!!quotePrice} />
          </View><RouteNotices quote={flow.quote} />
          <View style={[styles.paymentRow, { backgroundColor: theme.roles.subtleSurface }]}><View style={[styles.paymentIcon,
            { backgroundColor: theme.roles.elevatedSurface }]}><VimaGlyph name="payment" color={theme.roles.control} /></View>
            <VimaText variant="bodySmall" style={[styles.fill, styles.center, !flow.quote.paymentMethod && { color: theme.roles.textSecondary }]}>{flow.quote.paymentMethod ?? 'Método de pago no configurado'}</VimaText>
            <View style={styles.paymentIcon} pointerEvents="none" />
          </View>
        </> : null}
        <VimaButton label="Solicitar viaje" onPress={() => { void flow.submit(); }} haptic="requestRide"
          loading={flow.phase === 'requesting'} disabled={!flow.canSubmit} />
      </> : flow.trip && ['completed', 'cancelled', 'expired'].includes(flow.phase) ? <JourneyClosure trip={flow.trip} onHome={goHome} /> : assignment ? <>
        <JourneyStatus trip={flow.trip!} />
        <View style={[styles.driverCard, presentation.card]}>
          <View style={styles.row}>
            <View style={[styles.avatar, { backgroundColor: theme.roles.positiveWash }]}><VimaGlyph name="profile" color={theme.roles.positiveStrong} /></View>
            <View style={styles.fill}><VimaText variant="bodyMedium">{assignment.driver.name}</VimaText>
              <View style={styles.rating}><VimaGlyph name="star" color={theme.roles.warning} /><VimaText variant="bodySmall">{assignment.driver.rating}</VimaText></View>
            </View>
          </View>
          {['ASSIGNED', 'ARRIVED_PICKUP'].includes(flow.trip?.requestState ?? 'ASSIGNED') ? <View style={[styles.pin, { backgroundColor: theme.roles.positiveWash }]}><VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>PIN</VimaText>
            <VimaText variant="h1" selectable accessibilityLabel={`PIN ${assignment.pin.split('').join(' ')}`}>{assignment.pin}</VimaText></View> : null}
          <View style={styles.vehicle}>
            {boundaries.vehicleImage ? <Image source={boundaries.vehicleImage} style={styles.vehicleImage} resizeMode="contain" />
              : <View style={[styles.vehicleImage, { backgroundColor: theme.roles.subtleSurface }]} accessible accessibilityLabel="Imagen del vehículo no disponible"><VimaGlyph name="car" color={theme.roles.control} /></View>}
            <View style={styles.fill}><VimaText variant="bodyMedium">{assignment.vehicle.name}</VimaText>
              <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>{assignment.vehicle.color}</VimaText>
              <VimaText variant="h3" selectable>{assignment.vehicle.plate}</VimaText></View>
          </View>
        </View>
        <View style={styles.row}><VimaButton style={styles.fill} secondary communication icon="phone" label="Llamar" onPress={() => boundaries.call(assignment)} disabled={blocked || !boundaries.communicationAvailable} />
          <VimaButton style={styles.fill} secondary icon="shield" label="Seguridad" onPress={() => boundaries.safety(assignment)} disabled={!boundaries.communicationAvailable} /></View>
        <TextAction danger label="Cancelar viaje" onPress={() => { void flow.act('cancel'); }} disabled={blocked || !['ASSIGNED', 'ARRIVED_PICKUP'].includes(flow.trip?.requestState ?? 'ASSIGNED')} />
        {flow.trip?.lifecycle?.settlement ? <VimaText variant="bodyMedium" style={styles.center}>Efectivo: {money(flow.trip.lifecycle.settlement.price.totalMinor / 100, 'MXN')}</VimaText> : null}
        {flow.trip?.lifecycle?.disputeId ? <VimaText variant="caption" selectable style={styles.center}>Referencia de pago: {flow.trip.lifecycle.disputeId}</VimaText> : null}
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
          <MatchingProgress />
          <View style={styles.matchingActions}>
          <VimaButton style={styles.fill} secondary compact label="Editar" onPress={() => { void edit(); }} disabled={blocked} />
          {boundaries.schedule ? <VimaButton style={styles.fill} secondary compact label="Programar" onPress={() => { void schedule(); }} disabled={blocked} /> : null}
          <VimaButton style={styles.fill} secondary danger label="Cancelar" onPress={() => { void flow.act('cancel'); }} disabled={blocked} />
          </View>
        </> : <View style={styles.matchingActions}>
          <View style={styles.fill}><MatchingProgress /></View>
          <VimaButton secondary danger label="Cancelar" onPress={() => { void flow.act('cancel'); }} disabled={blocked} />
        </View>}
      </> : null}
      </View>
    </ScrollView>
  </Animated.View></PassengerScenePresence>;
  return <View testID="passenger-root" style={[styles.root, { backgroundColor: theme.roles.background }]}>
    <View testID="passenger-map-surface" collapsable={false} style={styles.primarySurface}
      onLayout={(event) => { setHeight(event.nativeEvent.layout.height); setMapWidth(event.nativeEvent.layout.width); setMapLayoutNavHeight(navHeight); }}>
      <PassengerRideShell trip={flow.trip} mapViewportStyle={[styles.mapViewport, { backgroundColor: theme.roles.background }]}
        map={{ ref: nativeMap, compass: false,
          onRegionIsChanging: event => { if (Number.isFinite(event.nativeEvent.bearing)) setMapBearing(event.nativeEvent.bearing); },
          onRegionWillChange: event => {
            locationVisibility.start();
            if (reviewLocationsOnly && event.nativeEvent.userInteraction) setMapUserControlled(true);
            if (compactConfirmation) setSettledCamera(undefined);
          }, onRegionDidChange: event => {
            if (compactConfirmation) setSettledCamera(++cameraRevision.current);
          if (Number.isFinite(event.nativeEvent.bearing)) setMapBearing(event.nativeEvent.bearing);
          locationVisibility.settled();
          const target = pendingCenter.current;
          if (target && !event.nativeEvent.userInteraction && event.nativeEvent.center.every((value, i) => Math.abs(value - target[i]!) < 0.00001)) {
            pendingCenter.current = null; setRecentering(false); setCentered(true); setHomePanNeedsRecenter(false);
            void semanticHaptics('pinCorrect');
          }
        }, onTouchStart: () => { pendingCenter.current = null; setRecentering(false); dismissKeyboard();
          if (!reviewLocationsOnly) setMapUserControlled(true);
          if (homeFloatingSearch) setHomePanNeedsRecenter(true); },
          onPress: event => { setIncident(null); if (pickingMap) setSelectedCoordinate(normalizeCoordinate(event.nativeEvent.lngLat)); },
          onDidFinishLoadingMap: () => { setMapReady(true); setMapFailed(false); }, onDidFailLoadingMap: () => setMapFailed(true) }}
        mapOverlay={compareRoutes && mapReady && !mapFailed && focused && mapRouteSelection && flow.origin && flow.destination
          ? <RouteMapOptions {...mapRouteSelection} map={nativeMap} cameraRevision={settledCamera}
            origin={flow.origin.coordinate} destination={flow.destination.coordinate}
            top={topOcclusion} right={mapWidth - (controlsFit ? t.spacing.mobileHorizontalMarginPx + mapControlSize + 8 : 8)}
            bottom={usefulHeight - (locationCtaVisible ? locationCtaHeight + t.spacing.scalePx[2]! : 0)} /> : null}
        mapContent={<PassengerMap quote={reviewLocationsOnly ? undefined : flow.quote}
          alternateRoutes={compareRoutes ? flow.routeChoices.filter(option => option.id !== flow.quote?.id) : undefined} assignment={assignment} requestState={flow.trip?.requestState} origin={flow.origin} destination={flow.destination}
          currentLocation={flow.currentLocation} onIncidentSelect={pickingMap ? undefined : setIncident}
          home={flow.phase === 'home' && !flow.destination}
          ready={mapReady} searchPresentationActive={flow.field !== null}
          recenter={recenter} fitRoute={routeFit} northRequest={northRequest} layers={mapLayers} displayKeyAvailable={hasDisplayKey} active={focused}
          manualSelection={pickingMap && selectedCoordinate ? { coordinate: selectedCoordinate,
            kind: flow.field === 'origin' && searchAction === 'map' ? 'origin' : 'destination' } : null}
          cameraMode={routeViewportActive || mapUserControlled ? 'user-controlled' : 'automatic'} config={mapConfig}
          topOcclusion={topOcclusion}
          locationCtaVisible={locationCtaVisible && !reviewRecenterVisible}
          homeBottomOcclusion={homeFloatingSearch ? bottomFootprint : undefined}
          layersMenuOpen={layersOpen}
          sheetHeight={interaction ? sheetFrameHeight - interaction.targetOffset : sheetFrameHeight * t.components.bottomSheetSnapPointsPercent[snap]! / 100} />}
        sheet={{ interaction, header, headerPanEnabled: !homeFloatingSearch, waitForGeometry: true, hitTestPolicy: detachedPanel ? 'content-only' : 'sheet',
          style: [styles.sheet, detachedPanel && styles.detachedSheet,
          !detachedPanel && roundedPassengerSheet && styles.roundedPassengerSheet], onVisibleHeightChange: reportVisibleSheetHeight }}
        renderPhase={() => content} />
      <View testID="passenger-top-chrome" pointerEvents="box-none" onTouchStart={dismissKeyboard}
        onLayout={event => setTopChromeHeight(event.nativeEvent.layout.height)}
        style={[styles.topChrome, homeNormal && styles.homeTopChrome, { top: homeNormal ? topInset + 8 : topFrameShift + 8 }]}>
        {homeNormal ? <>
          <Image source={require('../../../assets/brand/vima_header_lockup_final.png')}
            style={styles.headerLockup}
            resizeMode="contain" accessibilityLabel="Vima" />
          <Pressable accessibilityRole="button" accessibilityLabel="Notificaciones" accessibilityHint="Módulo no disponible"
            accessibilityState={{ disabled: true }} disabled hitSlop={4}
            style={[styles.notification, { backgroundColor: theme.roles.elevatedSurface }]}>
            <VimaGlyph name="notifications" color={theme.roles.control} />
          </Pressable>
        </> : <>
          {!matching && !assignment && flow.phase !== 'requesting' ? <Animated.View style={backPress.style}><Pressable accessibilityRole="button" accessibilityLabel="Volver"
            onPressIn={backPress.onPressIn} onPressOut={backPress.onPressOut} onPress={goBack}
            style={({ pressed }) => [styles.headerSide, { backgroundColor: theme.roles.elevatedSurface },
              pressed && presentation.pressed]}><VimaGlyph name="back" color={theme.roles.control} /></Pressable></Animated.View> : null}
          {!confirmationPillVisible && !matching ? <VimaText variant={assignment ? 'bodyMedium' : 'h3'}
            style={[styles.headerTitle, { color: theme.roles.textPrimary }]} accessibilityRole="header">
            {assignment ? lifecycleTitle : ''}
          </VimaText> : null}
        </>}
      </View>
      {confirmationPillVisible ? <FloatingScreenTitle
        title={compareRoutes ? 'Elige tu ruta' : 'Confirma tu viaje'}
        top={topFrameShift + confirmationPillTop} /> : null}
      {mapReady && controlsFit ? <View pointerEvents="box-none"
        testID="passenger-map-controls"
        style={[styles.mapControls, { bottom: homeFloatingSearch
          ? bottomFootprint + t.spacing.scalePx[1]!
          : (interaction ? sheetFrameHeight - interaction.targetOffset : 0) + t.spacing.scalePx[2]! }]}>
        <MapControls available={hasDisplayKey} layers={mapLayers}
          themeControl={<VimaThemeToggle />}
          compass={<MapCompass size={40} bearing={mapBearing} ready={mapReady && !mapFailed}
            onPress={() => setNorthRequest(value => (value ?? 0) + 1)} />}
          open={layersOpen} onOpen={() => setLayersOpen((value) => !value)} onToggle={toggleMapLayer} />
      </View> : null}
      {reviewRecenterVisible ? <View testID="passenger-review-recenter" pointerEvents="box-none"
        style={[styles.reviewRecenter, { top: topFrameShift + 8 }]}>
        <LocationCTA busy={false} onPress={recenterMap} label="Recentrar ubicaciones" iconOnly />
      </View> : null}
      {locationCtaVisible && !reviewRecenterVisible ?
        <View testID="passenger-location-cta" pointerEvents="box-none"
          style={[styles.locationCTA, { bottom: (homeFloatingSearch ? bottomFootprint + t.spacing.scalePx[1]!
            : height - usefulHeight + t.spacing.scalePx[2]!) }]}>
          {centered ? <CenteredToast /> : <LocationCTA busy={recentering} onPress={recenterMap}
            label={routeCanRecenter ? 'Recentrar ruta' : undefined} />}
        </View> : null}
      {incident && (interaction?.targetOffset ?? sheetFrameHeight) > chromeBottom + 100 ? <IncidentCard details={incident}
        topOffset={topFrameShift + chromeBottom + 12} maxHeight={Math.min(200, (interaction?.targetOffset ?? sheetFrameHeight) - chromeBottom - 24)} onClose={() => setIncident(null)} /> : null}
      {!mapFailed && flow.phase === 'home' && !flow.field && !reviewing && (flow.originStatus === 'loading' || flow.originStatus === 'unavailable') ?
        <ElementEntrance style={[styles.mapStatus, presentation.floating, { top: topFrameShift + chromeBottom + 12 }]}><Animated.View style={locationErrorPress.style}><Pressable accessibilityRole="button" accessibilityLabel="Origen"
          onPressIn={locationErrorPress.onPressIn} onPressOut={locationErrorPress.onPressOut}
          onPress={() => openField('origin')} style={styles.row}><VimaGlyph name="info" color={theme.roles.location} /><VimaText variant="caption" accessibilityLiveRegion="polite">
          {flow.originStatus === 'loading' ? 'Obteniendo tu ubicación...' : 'No se pudo obtener tu ubicación'}</VimaText></Pressable></Animated.View></ElementEntrance> : null}
      {mapFailed ? <View style={[styles.mapStatus, presentation.floating, { top: topFrameShift + chromeBottom + 12 }]}><VimaGlyph name="warning" color={theme.roles.warning} />
        <VimaText variant="caption">No se pudo cargar el mapa</VimaText></View> : null}
    </View>
    <PassengerBottomNavigation visible={navVisible} bottomInset={bottomInset} onHome={goHome} onProfile={boundaries.account} />
    <VimaLaunchSurface active={focused} ready={(mapReady || mapFailed) && settledSheetHeight !== undefined && mapWidth > 0} />
    {boundaries.renderRestoration?.({ ready: flow.activeReady, error: flow.activeError, retry: flow.retry })}
  </View>;
}

function SmallPin({ color }: { color: string }) {
  const theme = useVimaTheme();
  return <View accessible={false} style={styles.pinBox}><View style={[styles.pinShape, { backgroundColor: color }]} />
    <View style={[styles.pinCore, { backgroundColor: theme.roles.onAction }]} /></View>;
}
function FloatingScreenTitle({ title, top }: { title: 'Confirma tu viaje' | 'Elige tu ruta'; top: number }) {
  const theme = useVimaTheme();
  return <ElementEntrance key={title} testID="passenger-confirmation-pill" pointerEvents="none" exit
    timing={motionTimings.state} style={[styles.floatingTitle, { top, backgroundColor: theme.roles.elevatedSurface }]}>
    <VimaText variant="bodyMedium" numberOfLines={1} accessibilityRole="header"
      style={[styles.floatingTitleText, { color: theme.roles.textPrimary }]}>{title}</VimaText>
  </ElementEntrance>;
}
function StatusNotice({ children, retry = false }: { children: string; retry?: boolean }) {
  const theme = useVimaTheme();
  return <View style={[styles.notice, { backgroundColor: theme.roles.locationWash }]}>
    <VimaGlyph name={retry ? 'refresh' : 'info'} color={theme.roles.location} />
    <VimaText variant="caption" accessibilityLiveRegion="polite" style={[styles.fill, styles.center]}>{children}</VimaText>
    <View pointerEvents="none" style={styles.noticeGlyphSpace} />
  </View>;
}
function MatchingProgress() {
  const theme = useVimaTheme();
  return <View accessible={false} style={styles.progress}>
    <View style={[styles.progressActive, { backgroundColor: theme.roles.positiveStrong }]} />
    <View style={[styles.progressDot, { backgroundColor: theme.roles.positiveStrong, borderColor: theme.roles.surface }]} />
    <View style={[styles.progressRest, { backgroundColor: theme.roles.disabledSurface }]} />
    <View style={[styles.progressIdle, { backgroundColor: theme.roles.disabledSurface }]} />
    <View style={[styles.progressIdle, { backgroundColor: theme.roles.disabledSurface }]} />
  </View>;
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
    <View style={styles.addressSide}><View style={[styles.originDot, { backgroundColor: theme.roles.positive }]} /></View>
    <View style={styles.fill}>
      <VimaText variant="caption" style={[styles.center, { color: theme.roles.textSecondary }]}>Origen</VimaText>
      <VimaText variant="bodySmall" style={styles.center}>{status === 'loading' ? 'Obteniendo tu ubicación...' : status === 'unavailable'
        ? 'No se pudo obtener tu ubicación' : status === 'automatic' ? 'Tu ubicación actual' : place?.name}</VimaText>
      {place?.address ? <VimaText variant="caption" style={[styles.center, { color: theme.roles.textSecondary }]} numberOfLines={1}>{place.address}</VimaText> : null}
    </View>
    <View style={styles.addressSide}><VimaGlyph name="chevron" /></View>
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
    <View style={styles.addressSide}><SmallPin color={color} /></View>
    <View style={styles.fill}><VimaText variant="caption" style={[styles.center, { color: theme.roles.textSecondary }]}>{label}</VimaText>
      <VimaText variant="bodySmall" style={[styles.center, !place && { color: theme.roles.textSecondary }]} numberOfLines={1}>{place?.name ?? label}</VimaText>
      {place ? <VimaText variant="caption" style={[styles.center, { color: theme.roles.textSecondary }]} numberOfLines={1}>{place.address}</VimaText> : null}</View>
    <View style={styles.addressSide} pointerEvents="none" />
  </Pressable></Animated.View>;
}
function PlaceRow({ place, onPress, resolveMedia, rich = false, highlighted = false, presentation = 'card', animateEntry = false, staggerIndex, exit = false }: { place: PlaceSuggestion; onPress: () => void;
  resolveMedia?: PassengerGateway['resolvePlaceMedia']; rich?: boolean; highlighted?: boolean; presentation?: 'card' | 'list'; animateEntry?: boolean;
  staggerIndex?: number; exit?: boolean }) {
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const presentationStyles = usePassengerPresentation();
  return <ElementEntrance testID={presentation === 'list' && exit ? 'passenger-search-row-presence' : undefined}
    timing={animateEntry ? motionTimings.listEnter : undefined} distance={animateEntry ? motionDistances.listEnterY : 0}
    staggerIndex={animateEntry ? staggerIndex : undefined} enter={animateEntry} exit={exit}><Animated.View style={feedback.style}><Pressable
    accessibilityRole="button" accessibilityLabel={`${place.name}, ${place.address}`} onPress={onPress}
    onPressIn={feedback.onPressIn} onPressOut={feedback.onPressOut}
    style={({ pressed }) => [presentation === 'list' ? styles.listRow : styles.recent,
      presentation === 'list' ? { backgroundColor: theme.roles.surface, borderBottomColor: theme.roles.border } : presentationStyles.card,
      rich && styles.richRecent, highlighted && { backgroundColor: theme.roles.positiveWash, borderBottomColor: 'transparent' }, pressed && presentationStyles.pressed,
      pressed && presentation === 'card' && styles.pressedElevation]}>
    <PlaceThumbnail place={place} resolveMedia={resolveMedia} size={rich ? 64 : 48} />
    <View style={styles.fill}><VimaText variant="bodyMedium">{place.name}</VimaText>
      <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }} numberOfLines={rich ? 2 : 1}>{place.address}</VimaText></View>
    <VimaGlyph name="chevron" color={theme.roles.controlMuted} />
  </Pressable></Animated.View></ElementEntrance>;
}
function HomeSectionHeading({ title, onOpen }: { title: string; onOpen: () => void }) {
  return <View style={styles.recentHeader}>
    <View style={styles.recentHeaderSide} pointerEvents="none" />
    <VimaText variant="bodyMedium" accessibilityRole="header" style={styles.recentHeaderTitle}>{title}</VimaText>
    <View style={styles.recentHeaderSide}><TextAction label="Ver todos" onPress={onOpen} /></View>
  </View>;
}
function SavedSlotEntry({ label, place, onChange, onRemove }: { label: string; place: Place | null;
  onChange: () => void; onRemove: () => void }) {
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  return <View style={[styles.savedEntry, presentation.card]}>
    <VimaText variant="bodyMedium" style={styles.center}>{label}</VimaText>
    <VimaText variant="bodySmall" style={[styles.center, { color: theme.roles.textSecondary }]} numberOfLines={2}>{place ? `${place.name} · ${place.address}` : 'Sin configurar'}</VimaText>
    <View style={styles.savedActions}><TextAction label={place ? 'Cambiar' : 'Configurar'} onPress={onChange} />
      {place ? <TextAction danger label="Eliminar" onPress={onRemove} /> : null}</View>
  </View>;
}
function QuickPlace({ label, icon, tone, onPress }: { label: string; icon: VimaGlyphName;
  tone: 'home' | 'work' | 'favorite'; onPress?: () => void }) {
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  const color = tone === 'home' ? theme.roles.positiveStrong : tone === 'work' ? theme.roles.locationStrong : theme.roles.danger;
  const tint = { backgroundColor: tone === 'home' ? theme.roles.positiveWash
    : tone === 'work' ? theme.roles.locationWash : theme.roles.dangerWash };
  const content = <><VimaGlyph name={icon} color={color} size={20} /><VimaText variant="caption" style={{ flexShrink: 1 }} numberOfLines={1}>{label}</VimaText></>;
  return <ElementEntrance style={styles.fill}>{onPress ? <Animated.View style={[styles.fill, styles.quickElevation, feedback.style]}><Pressable
    accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    onPressIn={feedback.onPressIn} onPressOut={feedback.onPressOut}
    style={({ pressed }) => [styles.quickPlace, tint, pressed && presentation.pressed]}>{content}</Pressable></Animated.View>
    : <View accessible accessibilityLabel={label} style={[styles.quickPlace, tint]}>{content}</View>}</ElementEntrance>;
}
function Metric({ icon, value, label, emphasis = false }: { icon: VimaGlyphName; value: string; label: string; emphasis?: boolean }) {
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  return <View style={[styles.metric, presentation.field, emphasis && { borderColor: theme.roles.positiveStrong,
    backgroundColor: theme.roles.positiveWash }]}><VimaGlyph name={icon} color={emphasis ? theme.roles.positiveStrong : theme.roles.control} />
    <ElementEntrance key={value} timing={motionTimings.state}><VimaText variant="bodyMedium" style={[styles.center,
      emphasis && { color: theme.roles.positiveStrong }]}>{value}</VimaText></ElementEntrance>
    <VimaText variant="caption" style={[styles.center, { color: theme.roles.textSecondary }]}>{label}</VimaText></View>;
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
      : disabled ? theme.roles.disabledText : theme.roles.locationStrong }]}>{label}</VimaText></Pressable></Animated.View>;
}

const [xs, sm, md, lg, base] = t.spacing.scalePx as [number, number, number, number, number];
const styles = StyleSheet.create({
  routeConfirmationContent: { gap: 8, paddingTop: 4 },
  fill: { flex: 1 }, center: { textAlign: 'center' },
  root: { flex: 1 },
  primarySurface: { flex: 1 },
  mapViewport: { marginHorizontal: 4, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    overflow: 'hidden' },
  topChrome: { position: 'absolute', left: 16, right: 16, minHeight: 48, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', zIndex: 2 },
  homeTopChrome: { minHeight: 44 },
  headerLockup: { position: 'absolute', top: 6, left: 0, width: 672 * 35 / 200, height: 35,
    ...elevationStyle('level1', t.colors.carbon) },
  headerSide: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', borderRadius: t.radii.pillPx },
  notification: { position: 'absolute', top: 0, right: 0, width: 52, height: 52,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: t.radii.pillPx,
    ...elevationStyle('level2', t.colors.carbon) },
  headerTitle: { flex: 1, textAlign: 'center' },
  floatingTitle: { position: 'absolute', alignSelf: 'center', height: confirmationPillHeight,
    paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', borderRadius: t.radii.pillPx,
    zIndex: 3, ...elevationStyle('level1', t.colors.carbon) },
  floatingTitleText: { fontFamily: interFamilies[600], fontSize: 16, fontWeight: '600',
    textAlign: 'center' },
  sheet: { overflow: 'hidden' },
  roundedPassengerSheet: { borderTopLeftRadius: passengerPanelTopRadius, borderTopRightRadius: passengerPanelTopRadius },
  detachedSheet: { overflow: 'visible', backgroundColor: 'transparent', borderWidth: 0, boxShadow: [] },
  detachedPanelHeader: { paddingBottom: sm },
  detachedPanelBackground: { position: 'absolute', top: 0, left: 0, right: 0,
    borderTopLeftRadius: passengerPanelTopRadius,
    borderTopRightRadius: passengerPanelTopRadius, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  detachedPanelContent: { backgroundColor: 'transparent', borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0, overflow: 'hidden' },
  sheetHeader: { paddingHorizontal: base, alignItems: 'center', paddingTop: sm, paddingBottom: md, gap: sm },
  handle: { width: t.spacing.scalePx[7], height: t.spacing.scalePx[0], borderRadius: t.radii.pillPx },
  content: { paddingHorizontal: t.spacing.mobileHorizontalMarginPx, paddingBottom: base, gap: md },
  homeContent: { gap: sm },
  originField: { ...surfaces.field, minHeight: t.components.inputPrimary.heightPx, flexDirection: 'row', alignItems: 'center', gap: md,
    paddingHorizontal: md, paddingVertical: sm, ...elevationStyle('level1', t.colors.carbon) },
  originDot: { width: sm, height: sm, borderRadius: t.radii.pillPx },
  row: { flexDirection: 'row', alignItems: 'center', gap: md },
  homeSearchFrame: { position: 'relative', alignSelf: 'stretch', height: homeSearchHeight },
  homeSearch: { ...surfaces.card, width: '100%', height: homeSearchHeight, borderRadius: 24,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 24,
    ...elevationStyle('level1', t.colors.carbon) },
  searchPrompt: { textAlign: 'center', flexShrink: 1 },
  homeSearchIconFrame: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  pressedElevation: { boxShadow: [] },
  quickRow: { height: 44, flexDirection: 'row', alignItems: 'stretch', gap: sm },
  quickElevation: { borderRadius: 16, ...elevationStyle('level1', t.colors.carbon) },
  quickPlace: { flex: 1, minWidth: 0, height: 44, minHeight: 44, borderRadius: 16, overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: xs, gap: xs },
  savedActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: md },
  savedEntry: { ...surfaces.card, gap: sm, padding: md, ...elevationStyle('level1', t.colors.carbon) },
  recentHeader: { flexDirection: 'row', alignItems: 'center', gap: xs, marginTop: xs },
  recentHeaderSide: { flex: 1, minWidth: 0 },
  recentHeaderTitle: { flex: 2, minWidth: 0, textAlign: 'center' },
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
  addressSide: { width: t.components.iconSizesPx[2], alignItems: 'center', justifyContent: 'center' },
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
  searchFieldFrame: { position: 'relative', alignSelf: 'stretch' },
  searchField: { ...surfaces.card, height: t.components.inputPrimary.heightPx, borderRadius: t.radii.pillPx,
    paddingHorizontal: md, flexDirection: 'row', alignItems: 'center', gap: sm, ...elevationStyle('level1', t.colors.carbon) },
  searchInput: { ...textStyle({ variant: 'body', weight: 400 }), flex: 1, height: t.components.inputPrimary.heightPx },
  contributionInput: { ...surfaces.field, ...textStyle({ variant: 'body', weight: 400 }), height: t.components.inputPrimary.heightPx,
    paddingHorizontal: md },
  searchSkeleton: { ...surfaces.field, height: t.components.buttonPrimary.heightPx, justifyContent: 'center', gap: sm, paddingHorizontal: md },
  emptyIcon: { width: 64, height: 64, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: t.radii.pillPx, marginTop: lg },
  successIcon: { width: 64, height: 64, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: t.radii.pillPx, marginTop: lg },
  skeletonLine: { width: '62%', height: sm, borderRadius: t.radii.pillPx },
  skeletonLineShort: { width: '40%', height: xs, borderRadius: t.radii.pillPx },
  matchingActions: { flexDirection: 'row', alignItems: 'center', gap: sm },
  matchingCopy: { gap: md },
  matchingTitle: { textAlign: 'center', alignSelf: 'center', maxWidth: '88%' },
  progress: { height: t.components.iconSizesPx[1], flexDirection: 'row', alignItems: 'center', marginVertical: sm },
  progressActive: { flex: 1, height: t.borders.standardWidthPx * 2 },
  progressDot: { width: t.components.iconSizesPx[0], height: t.components.iconSizesPx[0], borderRadius: t.radii.pillPx,
    borderWidth: t.borders.standardWidthPx * 2 },
  progressRest: { flex: 1, height: t.borders.standardWidthPx * 2 },
  progressIdle: { width: t.spacing.scalePx[2], height: t.spacing.scalePx[2], borderRadius: t.radii.pillPx,
    marginLeft: md },
  textAction: { minHeight: 44, paddingVertical: sm, paddingHorizontal: xs, justifyContent: 'center', borderRadius: t.radii.smallPx },
  link: {}, dangerText: {},
  notice: { marginHorizontal: base, marginBottom: sm, flexDirection: 'row', alignItems: 'center', gap: sm,
    paddingHorizontal: md, paddingVertical: md, borderRadius: t.radii.fieldPx },
  noticeGlyphSpace: { width: t.components.iconSizesPx[2] },
  driverCard: { ...surfaces.card, gap: md, padding: md },
  avatar: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: t.radii.pillPx },
  rating: { flexDirection: 'row', alignItems: 'center', gap: xs },
  pin: { alignItems: 'center', paddingVertical: sm, gap: xs, borderRadius: t.radii.fieldPx },
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: md },
  vehicleImage: { width: 88, height: 72, borderRadius: t.radii.fieldPx, alignItems: 'center', justifyContent: 'center', padding: sm },
  mapStatus: { ...surfaces.floating, position: 'absolute', top: lg, alignSelf: 'center', padding: md,
    flexDirection: 'row', alignItems: 'center', gap: sm, borderRadius: t.radii.pillPx },
  mapControls: { position: 'absolute', right: t.spacing.mobileHorizontalMarginPx },
  locationCTA: { position: 'absolute', alignSelf: 'center' },
  reviewRecenter: { position: 'absolute', right: t.spacing.mobileHorizontalMarginPx },
});
