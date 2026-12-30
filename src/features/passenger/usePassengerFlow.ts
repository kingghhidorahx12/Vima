import { samePickup, withinPickupArea } from '../../services/geospatial/pickup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useCriticalTripCommand, tripKey, tripQueryOptions } from '../trip/queries';
import { canRequest, isMatching, passengerPhase, passengerTrip, validDraft, validPlace, type OriginStatus, type PassengerGateway, type PassengerTrip, type Place, type RideQuote } from './model';
import { requestPassengerRide } from './requests';
import { createPassengerIdentity, type IdentityFence } from './tripIdentity';
import { assertCurrentTrip } from '../trip/reconciliation';
import type { PlaceSuggestion } from '../../services/geospatial/contracts';
import { approvedLocalPlaces } from '../../services/geospatial/localPlaces';
import { createSearchCoordinator } from '../../services/geospatial/searchCoordinator';
import { geospatialClientConfig } from '../../services/geospatial/config';
import { isGeographicQuery } from '../../services/geospatial/regionalRanking';
import type { SavedSlot } from '../../services/geospatial/personalPlaces';
import { useMatchingProjection } from './useMatchingProjection';
import { ApiError } from '../../services/api/client';
import { GeospatialError } from '../../services/geospatial/contracts';
import { routeFitCandidate } from './usePassengerRouteFit';

let operationSequence = 0;
function operationId() { return `passenger-${Date.now()}-${++operationSequence}`; }

export function usePassengerFlow(gateway: PassengerGateway) {
  const client = useQueryClient();
  const connection = useSyncExternalStore(gateway.subscribeConnection, gateway.getConnection, gateway.getConnection);
  const [referenceOrigin, setReferenceOrigin] = useState<Place>();
  const [originChoice, setOrigin] = useState<{ place: Place; kind: 'automatic' | 'manual' }>();
  const [destination, setDestination] = useState<Place | null>(null);
  const [stops, setStops] = useState<readonly Place[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [draftRevision, setDraftRevision] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const locked = useRef(false);
  const [checkingPickup, setCheckingPickup] = useState(false);
  const [tripId, updateTripId] = useState<string>();
  const [identity] = useState(() => createPassengerIdentity(client, gateway, updateTripId));
  useEffect(() => { identity.resume(); return () => identity.dispose(); }, [identity]);
  const releaseIdentity = () => identity.adoptTripIdentity(null, 'release_terminal', identity.capture());
  const needsBootstrap = gateway.source === 'server' && !!gateway.activeRequest;
  const [activeReady, setActiveReady] = useState(!needsBootstrap);
  const [activeError, setActiveError] = useState<Error>();
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0);
  const bootstrapComplete = useRef(false);
  useEffect(() => {
    const fence = identity.capture();
    if (!needsBootstrap || connection !== 'online' || bootstrapComplete.current && fence.expectedTripId) return;
    const controller = new AbortController();
    void gateway.activeRequest!(controller.signal, { epoch: fence.epoch, expectedId: fence.expectedTripId }).then(incoming => {
      if (controller.signal.aborted || !identity.isCurrent(fence)) return;
      const active = identity.adoptTripIdentity(incoming, 'active_request_seed', fence);
      if (active) { setCheckingPickup(false); locked.current = false; setEditing(false); setConfirming(false); }
      bootstrapComplete.current = true; setActiveReady(true); setActiveError(undefined);
    }).catch(error => {
      if (!controller.signal.aborted && identity.isCurrent(fence)) { setActiveReady(false); setActiveError(error instanceof Error ? error : new Error('active_request_unavailable')); }
    });
    return () => controller.abort();
  }, [identity, gateway, needsBootstrap, connection, bootstrapAttempt]);
  const [field, setField] = useState<'origin' | 'destination' | null>(null);
  const [replaceFavorite,setReplaceFavorite]=useState<string>();
  const [savedPicker, setSavedPicker] = useState<SavedSlot | 'favorite' | null>(null);
  const [search, setSearch] = useState('');
  const [searchCoordinator] = useState(() => createSearchCoordinator(approvedLocalPlaces));
  const [followUpResults, setFollowUpResults] = useState<{ query: string; biasKey?: string; results: readonly PlaceSuggestion[] }>();
  const quoteOperation = useRef<{ draft: string; id: string } | undefined>(undefined);
  const [quoteExpired, setQuoteExpired] = useState(false);
  const [routeSelection, setRouteSelection] = useState<{ groupId: string; quoteId: string }>();
  const requestId = useRef<string | null>(null);
  const cancelCommand = useRef<{ fingerprint: string; id: string } | undefined>(undefined);
  const contributionRequest = useRef<{ fingerprint: string; id: string } | undefined>(undefined);
  const selection = useRef<AbortController | undefined>(undefined);
  const [selectionError, setSelectionError] = useState<Error>();
  const [resolving, setResolving] = useState(false);
  const [locationIssue, setLocationIssue] = useState<'permission' | 'services' | 'accuracy' | 'timeout'>();
  const location = useQuery({ queryKey: ['passenger', gateway.scope, 'location'], queryFn: async ({ signal }) => { try {
      let issue: typeof locationIssue;
      const result = await gateway.locate(signal, reason => { issue = reason; });
      if (!signal.aborted) setLocationIssue(result ? undefined : issue);
      return result;
    } catch (e) { if (signal.aborted) throw e; setLocationIssue(undefined); return null; } }, retry: false,
    staleTime: 30_000, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const recents = useQuery({ queryKey: ['passenger', gateway.scope, 'recents'], queryFn: ({ signal }) => gateway.recentPlaces(signal), retry: false });
  const favorites = useQuery({ queryKey: ['passenger', gateway.scope, 'favorites'],
    queryFn: ({ signal }) => gateway.favoritePlaces?.(signal) ?? Promise.resolve([]), retry: false,
    enabled: !!gateway.favoritePlaces });
  const savedSlots = useQuery({ queryKey: ['passenger', gateway.scope, 'saved-slots'],
    queryFn: ({ signal }) => gateway.savedSlots?.(signal) ?? Promise.resolve({ home: null, work: null }),
    enabled: !!gateway.savedSlots, retry: false });
  // A late geolocation result can update its query, never an explicit selection.
  const origin = originChoice?.kind === 'manual' ? originChoice.place : location.data ?? null;
  // An address is supplemental. Never let a late lookup change a quote key or replace a chosen pickup.
  const gps = location.data;
  const searchBias = gps?.coordinate ?? origin?.coordinate;
  const searchBiasKey = searchBias?.join(',');
  const address = useQuery({ queryKey: ['passenger', gateway.scope, 'gps-address', gps?.id, gps?.coordinate],
    enabled: !!gateway.reversePlace && !!gps && !gps.address && gps.id.startsWith('current-location:'),
    queryFn: async ({ signal }) => (await gateway.reversePlace!(gps!.coordinate, signal))?.address ?? '',
    retry: false, staleTime: Infinity });
  const displayOrigin = useMemo(() => origin && gps && origin.id === gps.id && !origin.address &&
    origin.coordinate[0] === gps.coordinate[0] && origin.coordinate[1] === gps.coordinate[1] && address.data
    ? { ...origin, address: address.data } : origin, [origin, gps, address.data]);
  const discoveryRegion = origin?.regionId ?? 'atlacomulco';
  const discovery = useQuery({ queryKey: ['passenger', gateway.scope, 'discovery', discoveryRegion],
    queryFn: ({ signal }) => gateway.discoverPlaces?.(discoveryRegion, signal) ?? Promise.resolve({ popular: [], featured: [] }),
    enabled: field !== null && !search.trim() && !!gateway.discoverPlaces, retry: false, staleTime: 60_000 });
  const places = useQuery({ queryKey: ['passenger', gateway.scope, 'places', field, search, searchBiasKey],
    queryFn: async ({ signal }) => {
      const results = gateway.suggestPlaces ? await gateway.suggestPlaces(search, signal, searchBias)
        : await gateway.findPlaces(search, signal);
      if (!signal.aborted) searchCoordinator.remember(search, results, searchBias);
      return results;
    }, enabled: field !== null && search.trim().length > 0, retry: false, gcTime: 0, staleTime: 0,
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[5] === searchBiasKey ? previous : undefined });
  const geography = useQuery({ queryKey: ['passenger', gateway.scope, 'geography', field, search, origin?.coordinate],
    queryFn: async ({ signal }) => gateway.findPlaces(search, signal),
    enabled: field !== null && isGeographicQuery(search), retry: false, staleTime: 0 });
  useEffect(() => () => { selection.current?.abort(); gateway.closePlaces?.(); }, [gateway]);
  const cancelSelection = () => { selection.current?.abort(); selection.current = undefined; setResolving(false); setSelectionError(undefined); };
  const originStatus: OriginStatus = originChoice?.kind ?? (location.isPending ? 'loading' : location.data ? 'automatic' : 'unavailable');
  const trip = useQuery({ ...tripQueryOptions(gateway, tripId ?? '', identity.context()), enabled: !!tripId && connection === 'online',
    select: passengerTrip, retry: false });
  const draftStops = trip.data?.phase === 'expired' ? trip.data.quote.stops : stops;
  const drafting = confirming || editing || trip.data?.phase === 'cancelled' || trip.data?.phase === 'expired';
  const quote = useQuery({ queryKey: ['passenger', gateway.scope, 'quote', origin, referenceOrigin, destination, draftStops, draftRevision],
    queryFn: async ({ signal }) => {
      const draft = { origin: displayOrigin!, ...(referenceOrigin ? {referenceOrigin} : {}), destination: destination!, stops: draftStops };
      const fingerprint = JSON.stringify([draftRevision, draft]);
      if (quoteOperation.current?.draft !== fingerprint) quoteOperation.current = { draft: fingerprint, id: operationId() };
      const incoming = await gateway.quote(draft, signal, quoteOperation.current.id);
      if (!routeFitCandidate(incoming, draft.origin, draft.destination) || gateway.source === 'server' &&
        JSON.stringify(incoming.stops.map(place => [place.id, place.coordinate])) !==
        JSON.stringify(draft.stops.map(place => [place.id, place.coordinate]))) throw new GeospatialError('route_unavailable');
      return incoming;
    },
    enabled: drafting && validDraft(origin, destination) && connection === 'online', retry: false,
    staleTime: Infinity, refetchOnMount: false, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const quoteExpiry = quote.data?.pricing ? (quote.data.pricing.status === 'priced' ? quote.data.pricing.quote : quote.data.pricing.routePreview).expiresAt : undefined;
  useEffect(() => {
    if (!drafting || !quoteExpiry) return;
    let timer: ReturnType<typeof setTimeout>;
    const expire = () => {
      const remaining = quoteExpiry - Date.now();
      if (remaining > 0) { timer = setTimeout(expire, Math.min(2_147_483_647, remaining)); return; }
      quoteOperation.current = undefined; setQuoteExpired(true);
      void client.invalidateQueries({ queryKey: ['passenger', gateway.scope, 'quote'] });
    };
    timer = setTimeout(expire, Math.max(0, Math.min(2_147_483_647, quoteExpiry - Date.now())));
    return () => clearTimeout(timer);
  }, [drafting, quoteExpiry, client, gateway.scope]);
  useEffect(() => {
    const fence = identity.capture();
    if (connection === 'online' && fence.expectedTripId)
      void client.fetchQuery(tripQueryOptions(gateway, fence.expectedTripId, identity.context(fence))).catch(() => {});
  }, [connection, tripId, client, gateway, identity]);

  const request = useMutation({ mutationFn: async ({ snapshot, fence, id }: { snapshot: RideQuote; fence: IdentityFence; id: string }) => {
    assertCurrentTrip(identity.context(fence));
    try {
      const receipt = await requestPassengerRide(gateway, snapshot, id, { epoch: fence.epoch });
      assertCurrentTrip(identity.context(fence));
      return { receipt, origin: 'request_receipt' as const };
    }
    catch (error) {
      assertCurrentTrip(identity.context(fence));
      if (!(error instanceof ApiError) || error.code !== 'active_request_exists' || !gateway.activeRequest) throw error;
      const active = await gateway.activeRequest(undefined, { epoch: fence.epoch, expectedId: fence.expectedTripId });
      assertCurrentTrip(identity.context(fence));
      if (!active) throw error;
      return { receipt: active, origin: 'active_request_conflict_recovery' as const };
    }
  }, retry: false });
  // A lost create response must be reconciled with its original payload, even after quote refresh/expiry.
  const requestCurrent = !!request.variables && identity.isCurrent(request.variables.fence);
  const requestPending = requestCurrent && request.isPending;
  const ambiguousRequest = gateway.source === 'server' && requestCurrent && request.isError &&
    !(request.error instanceof ApiError && request.error.status >= 400 && request.error.status < 500);
  const command = useCriticalTripCommand(gateway);
  const commandCurrent = command.variables?.reconciliation?.isCurrent() ?? false;
  const commandPending = commandCurrent && command.isPending;
  const pending = checkingPickup || requestPending || commandPending || resolving;
  const phase = useMatchingProjection(trip.data, passengerPhase(trip.data, editing, confirming, requestPending), gateway.source === 'server');
  const quoteGroupId = quote.data?.id;
  const routeChoices = useMemo(() => quote.data ? [quote.data, ...(quote.data.alternatives ?? [])] : [], [quote.data]);
  const selectedQuote = routeSelection && routeSelection.groupId === quoteGroupId
    ? routeChoices.find(option => option.id === routeSelection.quoteId) ?? quote.data : quote.data;
  const canChooseRoute = phase === 'confirm' && !pending && !ambiguousRequest && !quote.isFetching && !!quoteGroupId;
  const chooseRoute = (quoteId: string) => {
    if (!canChooseRoute || locked.current || !quoteGroupId) return;
    if (quoteId === selectedQuote?.id || !routeChoices.some(option => option.id === quoteId)) return;
    requestId.current = null;
    setRouteSelection({ groupId: quoteGroupId, quoteId });
  };
  const activeQuote = ambiguousRequest || requestPending ? request.variables?.snapshot :
    phase === 'home' || phase === 'confirm' || phase === 'requesting' ? selectedQuote : trip.data?.quote;

  const applyPlace = (value: Place, target: 'origin' | 'destination', reference?: Place) => {
    if (pending || ambiguousRequest || isMatching(phase) || phase === 'assigned') return;
    requestId.current = null;
    // A new selection owns a new quote/route, even when the destination matches
    // an infinitely cached quote from a cancelled request. Retries keep this revision.
    setDraftRevision(operationId());
    if (target === 'origin') { setReferenceOrigin(reference); setOrigin({ place: value, kind: 'manual' }); } else {
      setDestination(value);
      setQuoteExpired(false);
      void gateway.sendPlaceSignal?.('place_selected', value)?.catch(() => {});
    }
    const nextOrigin = target === 'origin' ? value : origin;
    const nextDestination = target === 'destination' ? value : destination;
    setConfirming(validDraft(nextOrigin, nextDestination));
    setField(null); setSearch(''); searchCoordinator.clear();
    gateway.closePlaces?.();
  };
  const storePlace = async (slot: SavedSlot | 'favorite', value: Place, replaceId?: string) => {
      if (slot === 'favorite') {
        if (!gateway.saveFavorite) throw new Error('favorites_unavailable');
        await gateway.saveFavorite(value,replaceId);
        await client.invalidateQueries({ queryKey: ['passenger', gateway.scope, 'favorites'] });
      } else {
        if (!gateway.saveSavedSlot) throw new Error('saved_slots_unavailable');
        await gateway.saveSavedSlot(slot, value);
        await client.invalidateQueries({ queryKey: ['passenger', gateway.scope, 'saved-slots'] });
      }
  };
  const completeSavedSelection = async (value: Place) => {
    if (!savedPicker) return false;
    try {
      await storePlace(savedPicker,value,replaceFavorite);
      setSavedPicker(null); setField(null); setSearch(''); searchCoordinator.clear(); gateway.closePlaces?.();
    } catch { setSelectionError(new Error('No se pudo guardar el lugar')); }
    return true;
  };
  const choosePlace = async (value: Place | PlaceSuggestion, target = field ?? 'destination') => {
    if (pending || isMatching(phase) || phase === 'assigned') return;
    if ('coordinate' in value) { if (!await completeSavedSelection(value)) applyPlace(value, target); return; }
    if (!gateway.resolvePlace) return;
    cancelSelection();
    const controller = new AbortController(); selection.current = controller; setResolving(true);
    try {
      if ('kind' in value && value.kind === 'action') {
        if (!gateway.followPlaceAction) throw new Error('search_unavailable');
        const results = await gateway.followPlaceAction(value.id, controller.signal, searchBias);
        if (!controller.signal.aborted) setFollowUpResults({ query: search, biasKey: searchBiasKey, results });
        return;
      }
      const resolved = await gateway.resolvePlace(value.id, controller.signal);
      if (!controller.signal.aborted && !await completeSavedSelection(resolved)) applyPlace(resolved, target);
    } catch (error) {
      if (!controller.signal.aborted) setSelectionError(error instanceof Error ? error : new Error('search_unavailable'));
    } finally { if (selection.current === controller) { selection.current = undefined; setResolving(false); } }
  };
  const submitSearch = async () => {
    if (!gateway.searchPlaces || !search.trim() || pending) return;
    cancelSelection();
    const controller = new AbortController(); selection.current = controller; setResolving(true);
    try {
      const results = await gateway.searchPlaces(search, controller.signal, searchBias);
      if (!controller.signal.aborted) setFollowUpResults({ query: search, biasKey: searchBiasKey, results });
    } catch (error) {
      if (!controller.signal.aborted) setSelectionError(error instanceof Error ? error : new Error('search_unavailable'));
    } finally { if (selection.current === controller) { selection.current = undefined; setResolving(false); } }
  };
  const chooseMapCoordinate = async (coordinate: Place['coordinate'], target = field ?? 'destination', reference?: Place) => {
    if (reference && (target !== 'origin' || !withinPickupArea(reference.coordinate, coordinate))) return;
    if (pending || isMatching(phase) || phase === 'assigned') return;
    cancelSelection(); const controller = new AbortController(); selection.current = controller; setResolving(true);
    try {
      let resolved: Place | null = null;
      try { resolved = await gateway.reversePlace?.(coordinate, controller.signal) ?? null; }
      catch { /* The touched coordinate remains authoritative when Reverse is unavailable. */ }
      if (!controller.signal.aborted) {
        if (savedPicker && !resolved?.address) setSelectionError(new Error('No se pudo obtener la dirección del lugar'));
        else {
          const chosen = savedPicker && resolved ? { ...resolved, coordinate } :
            { id: `manual:${coordinate.join(',')}`, name: resolved?.name || 'Ubicación en el mapa',
              address: resolved?.address ?? '', coordinate };
          if (!await completeSavedSelection(chosen)) applyPlace(chosen, target, reference && !samePickup(reference.coordinate, coordinate) ? reference : undefined);
        }
      }
    } finally { if (selection.current === controller) { selection.current = undefined; setResolving(false); } }
  };
  const useCurrentLocationForSavedSlot = async () => {
    if (savedPicker !== 'home' && savedPicker !== 'work') return;
    const current = gps && address.data && !gps.address ? { ...gps, address: address.data } : gps;
    if (!validPlace(current)) return;
    if (current.address.trim()) await choosePlace(current);
    else await chooseMapCoordinate(current.coordinate);
  };
  const contributePlace = async (input: { name: string; coordinate: Place['coordinate']; reference?: string }) => {
    if (!gateway.contributePlace) { setSelectionError(new Error('Agregar lugar no disponible')); return null; }
    const fingerprint = `${input.name}|${input.coordinate.join(',')}|${input.reference ?? ''}`;
    if (contributionRequest.current?.fingerprint !== fingerprint)
      contributionRequest.current = { fingerprint, id: operationId() };
    cancelSelection(); const controller = new AbortController(); selection.current = controller; setResolving(true);
    try {
      const place = await gateway.contributePlace(input, contributionRequest.current.id, controller.signal);
      if (controller.signal.aborted) return null;
      contributionRequest.current = undefined;
      return place;
    } catch { if (!controller.signal.aborted) setSelectionError(new Error('No se pudo agregar el lugar')); return null; }
    finally { if (selection.current === controller) { selection.current = undefined; setResolving(false); } }
  };
  const automatic = originStatus === 'automatic' && origin?.id.startsWith('current-location:');
  const refreshLocation = () => location.refetch({ cancelRefetch: false });
  const chooseFreshLocation = async () => {
    if (pending || !field || savedPicker) return;
    cancelSelection();
    const controller = new AbortController();
    selection.current = controller;
    setResolving(true);
    try {
      const fix = await refreshLocation();
      if (controller.signal.aborted) return;
      if (!fix.data || fix.isError) { setSelectionError(new Error('GPS impreciso. Elige un punto en el mapa.')); return; }
      if (field === 'origin') { setReferenceOrigin(undefined); setOrigin(undefined); }
      else applyPlace(fix.data, field);
      setField(null); setSearch(''); gateway.closePlaces?.(); searchCoordinator.clear();
    } finally {
      if (selection.current === controller) { selection.current = undefined; setResolving(false); }
    }
  };
  // A refetch can outlive the route picker or a quote renewal.
  const submitContext = useRef<string | undefined>(undefined);
  const context = JSON.stringify([phase, draftRevision, selectedQuote?.id, field, connection]);
  useLayoutEffect(() => {
    submitContext.current = context;
    return () => { submitContext.current = undefined; };
  }, [context]);
  const submit = async () => {
    if (!activeReady || locked.current || phase !== 'confirm' || (ambiguousRequest ? connection !== 'online' || pending : !canRequest(selectedQuote, connection, pending, gateway))) return;
    locked.current = true;
    const fence = identity.capture();
    try {
      if (!ambiguousRequest && automatic && (location.isFetching || Date.now() - location.dataUpdatedAt > 30000)) {
        setCheckingPickup(true);
        const refreshed = await refreshLocation();
        if (!identity.isCurrent(fence) || submitContext.current !== context) return;
        setCheckingPickup(false);
        if (refreshed.isError || !refreshed.data) return 'gps-error';
        if (!origin || !samePickup(origin.coordinate, refreshed.data.coordinate)) return 'gps-updated';
        if (!canRequest(selectedQuote, connection, false, gateway)) return;
      }
      requestId.current ??= operationId(); // Keep on ambiguous failure/retry.
      const confirmed = await request.mutateAsync({ snapshot: ambiguousRequest ? request.variables!.snapshot : selectedQuote!, fence, id: requestId.current });
      if (!identity.isCurrent(fence)) return;
      identity.adoptTripIdentity(confirmed.receipt, confirmed.origin, fence);
      locked.current = false;
      setEditing(false); setConfirming(false);
      requestId.current = null;
    } catch (error) {
      if (!identity.isCurrent(fence)) return;
      if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.code !== 'active_request_exists') requestId.current = null;
      // Ambiguous failures retain the original quote and request ID for reconciliation.
    }
    finally { if (identity.isCurrent(fence)) { locked.current = false; setCheckingPickup(false); } }
  };
  const preserveDraft = (previous: RideQuote | undefined) => {
    if (!previous) return;
    setReferenceOrigin(previous.referenceOrigin);
    setOrigin(previous.referenceOrigin || originStatus === 'manual' ? { place: previous.origin, kind: 'manual' } : undefined);
    setDestination(previous.destination); setStops(previous.stops);
  };
  const act = async (name: 'cancel', reason: 'user' | 'edit' | 'schedule' = 'user') => {
    if (!tripId || locked.current || pending || connection !== 'online' || (phase === 'assigned' && !['ASSIGNED', 'ARRIVED_PICKUP'].includes(trip.data?.requestState ?? 'ASSIGNED'))) return;
    locked.current = true;
    const fence = identity.capture();
    try {
      const fingerprint = `${tripId}:${reason}`;
      if (cancelCommand.current?.fingerprint !== fingerprint) cancelCommand.current = { fingerprint, id: operationId() };
      await command.mutateAsync({ tripId, commandId: cancelCommand.current.id, name, payload: { reason, ...(trip.data?.assignment ? { assignmentId: trip.data.assignment.id } : {}) }, reconciliation: identity.context(fence) });
      if (!identity.isCurrent(fence)) return false;
      cancelCommand.current = undefined;
      // A newer assignment may have arrived while cancellation was in flight.
      const confirmed = client.getQueryData<PassengerTrip>(tripKey(tripId));
      if (confirmed?.phase !== 'cancelled' && confirmed?.phase !== 'expired') return false;
      preserveDraft(confirmed.quote);
      return true;
    }
    catch { /* No optimistic cancellation or search success. */ }
    finally { if (identity.isCurrent(fence)) locked.current = false; }
  };
  const edit = async () => {
    if (locked.current || pending || ambiguousRequest || phase === 'assigned') return false;
    const fence = identity.capture();
    if (isMatching(phase) && !await act('cancel', 'edit')) return false;
    if (!identity.isCurrent(fence)) return false;
    const previous = trip.data?.quote ?? quote.data;
    preserveDraft(previous);
    releaseIdentity();
    setEditing(true); setConfirming(false); setField(null); requestId.current = null;
    return true;
  };
  const schedule = async () => {
    if (locked.current || pending || ambiguousRequest || phase === 'assigned') return;
    const fence = identity.capture();
    const previous = trip.data?.quote ?? quote.data;
    if (isMatching(phase) && !await act('cancel', 'schedule')) return;
    if (!identity.isCurrent(fence)) return;
    preserveDraft(previous); releaseIdentity(); setEditing(true); setConfirming(false); setField(null); requestId.current = null;
    return previous;
  };
  const confirmLocations = async () => {
    if (!validDraft(origin, destination)) return;
    setQuoteExpired(false);
    void gateway.sendPlaceSignal?.('destination_confirmed', destination!)?.catch(() => {});
    try { if (gateway.recordConfirmedDestination) {
      await gateway.recordConfirmedDestination(destination!);
      await client.invalidateQueries({ queryKey: ['passenger', gateway.scope, 'recents'] });
    } } catch { setSelectionError(new Error('No se pudo guardar el destino reciente')); }
  };
  const saveFavorite = async (place: Place) => {
    try { await gateway.saveFavorite?.(place);
      await client.invalidateQueries({ queryKey: ['passenger', gateway.scope, 'favorites'] });
    } catch { setSelectionError(new Error('No se pudo guardar en Favoritos')); }
  };
  const removeFavorite = async (id: string) => {
    try { await gateway.removeFavorite?.(id);
      await client.invalidateQueries({ queryKey: ['passenger', gateway.scope, 'favorites'] });
    } catch { setSelectionError(new Error('No se pudo actualizar Favoritos')); }
  };
  const removeSavedSlot = async (slot: SavedSlot) => {
    try { await gateway.removeSavedSlot?.(slot);
      await client.invalidateQueries({ queryKey: ['passenger', gateway.scope, 'saved-slots'] });
    } catch { setSelectionError(new Error('No se pudo eliminar el lugar')); }
  };
  const error = activeError ?? selectionError ?? (requestCurrent ? request.error : null) ?? (commandCurrent ? command.error : null) ?? trip.error ?? quote.error ?? recents.error ?? favorites.error ?? savedSlots.error ?? places.error;
  const currentFollowUp = followUpResults?.query === search && followUpResults.biasKey === searchBiasKey ? followUpResults : undefined;
  const visiblePlaces = search.trim() ? searchCoordinator.visible(search, favorites.data ?? [],
    [...(geography.data ?? []), ...(recents.data ?? [])],
    currentFollowUp?.results ?? places.data,
    currentFollowUp || !places.isPlaceholderData ? search : undefined, searchBias) : [];
  return { locationIssue, checkingPickup, activeReady, activeError, phase, connection, quoteExpired, origin: displayOrigin, referenceOrigin, currentLocation: location.data ?? null, originStatus, destination, draftRevision, quote: activeQuote, quoteGroupId, routeChoices, chooseRoute, canChooseRoute, trip: trip.data, pending,
    refreshLocation, chooseFreshLocation, locationUpdatedAt: location.dataUpdatedAt, locationAvailable: !!location.data, locationLoading: location.isFetching, canUseCurrentLocation: validPlace(location.data),
    savedPicker, useCurrentLocationForSavedSlot, field, search, setSearch: (value: string) => {
      cancelSelection(); setFollowUpResults(undefined);
      if (!value.trim()) { gateway.closePlaces?.(); searchCoordinator.clear(); }
      setSearch(value);
    },
    places: visiblePlaces, settledQuery: search.trim().length >= geospatialClientConfig.noResultMinLength &&
      !places.isFetching && !geography.isFetching && (places.isSuccess || places.isError),
    recents: recents.data ?? [], favorites: favorites.data ?? [], savedSlots: savedSlots.data ?? { home: null, work: null },
    popular: discovery.data?.popular ?? [], featured: discovery.data?.featured ?? [],
    storePlace, saveFavorite, removeFavorite, removeSavedSlot, confirmLocations,
    loadingPlaces: !!search.trim() && (places.isFetching || resolving), loadingQuote: quote.isFetching, error,
    canSubmit: activeReady && phase === 'confirm' && (ambiguousRequest || !automatic || !location.isFetching) && (ambiguousRequest ? connection === 'online' && !pending : canRequest(selectedQuote, connection, pending, gateway)), choosePlace, chooseMapCoordinate,
    contributePlace, submitSearch, submit, act, edit, schedule,
    returnHome: () => {
      // Back never cancels or abandons an in-flight/active ride.
      if (locked.current || ambiguousRequest || requestPending || commandPending || isMatching(phase) || phase === 'assigned') return false;
      cancelSelection(); gateway.closePlaces?.(); searchCoordinator.clear();
      setField(null); setSearch(''); setFollowUpResults(undefined);
      setSavedPicker(null);
      setReferenceOrigin(undefined); setOrigin(undefined); setDestination(null); setStops([]); setConfirming(false); setEditing(false); releaseIdentity();
      setQuoteExpired(false);
      requestId.current = null; request.reset();
      return true;
    },
    openField: (target: 'origin' | 'destination') => {
      if (pending || ambiguousRequest || isMatching(phase) || phase === 'assigned') return;
      cancelSelection(); gateway.closePlaces?.(); searchCoordinator.clear(); setFollowUpResults(undefined); setField(target); setSearch('');
      setSavedPicker(null);
    },
    openSavedPicker: (target: SavedSlot | 'favorite', replaceId?: string) => {
      if (pending || ambiguousRequest || isMatching(phase) || phase === 'assigned') return;
      cancelSelection(); gateway.closePlaces?.(); searchCoordinator.clear(); setFollowUpResults(undefined);
      setReplaceFavorite(replaceId); setSavedPicker(target); setField('destination'); setSearch('');
    },
    closeField: () => { cancelSelection(); gateway.closePlaces?.(); searchCoordinator.clear(); setField(null); setSavedPicker(null); },
    retry: () => { if (activeError) { setBootstrapAttempt(value => value + 1); return; }
      if (ambiguousRequest) { void submit(); return; }
      if (quote.data) quoteOperation.current = undefined; cancelSelection(); request.reset(); command.reset(); void client.invalidateQueries({ queryKey: ['passenger', gateway.scope] });
      const fence = identity.capture();
      if (fence.expectedTripId) void client.fetchQuery(tripQueryOptions(gateway, fence.expectedTripId, identity.context(fence))).catch(() => {}); },
  };
}
