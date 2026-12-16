import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { INITIAL_EVENTS, ORGANIZERS, SOUND_SYSTEMS, VENUES } from '@/data/seedData';
import { fetchWordPressCatalog, WordPressCatalog } from '@/services/wordpressApi';
import { DancehallEvent, Organizer, SoundSystem, Venue } from '@/types/events';

const STORAGE_EVENTS_KEY = '@dancehallevents:custom_events_v1';
const STORAGE_SAVED_KEY = '@dancehallevents:saved_ids_v1';
const STORAGE_PLAN_KEY = '@dancehallevents:selected_plan_v1';
const STORAGE_WP_CACHE_KEY = '@dancehallevents:wp_catalog_cache_v1';

interface EventsContextValue {
  events: DancehallEvent[];
  soundSystems: SoundSystem[];
  organizers: Organizer[];
  venues: Venue[];
  savedIds: string[];
  selectedPlanId: string | null;
  regionSearch: string;
  isLoading: boolean;
  isRefreshing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  setRegionSearch: (value: string) => void;
  refreshData: () => Promise<void>;
  addEvent: (event: Omit<DancehallEvent, 'id'>) => DancehallEvent;
  toggleSave: (eventId: string) => void;
  isSaved: (eventId: string) => boolean;
  selectPlan: (planId: string) => void;
  getEventById: (id: string) => DancehallEvent | undefined;
}

const EventsContext = createContext<EventsContextValue | undefined>(undefined);

export function EventsProvider({ children }: { children: React.ReactNode }) {
  const [customEvents, setCustomEvents] = useState<DancehallEvent[]>([]);
  const [remoteEvents, setRemoteEvents] = useState<DancehallEvent[]>([]);
  const [remoteSounds, setRemoteSounds] = useState<SoundSystem[]>([]);
  const [remoteOrganizers, setRemoteOrganizers] = useState<Organizer[]>([]);
  const [remoteVenues, setRemoteVenues] = useState<Venue[]>([]);

  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [regionSearch, setRegionSearch] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const latestCatalogRef = useRef<WordPressCatalog>({
    events: [],
    soundSystems: [],
    organizers: [],
    venues: [],
    syncedAt: '',
  });

  const syncFromWordPress = useCallback(async (asRefresh: boolean) => {
    if (asRefresh) {
      setIsRefreshing(true);
    }
    try {
      const fresh = await fetchWordPressCatalog();
      if (!mountedRef.current) return;

      const prev = latestCatalogRef.current;
      const merged: WordPressCatalog = {
        events: fresh.events.length > 0 ? fresh.events : prev.events,
        soundSystems: fresh.soundSystems.length > 0 ? fresh.soundSystems : prev.soundSystems,
        organizers: fresh.organizers.length > 0 ? fresh.organizers : prev.organizers,
        venues: fresh.venues.length > 0 ? fresh.venues : prev.venues,
        syncedAt: fresh.syncedAt,
      };

      latestCatalogRef.current = merged;
      setRemoteEvents(merged.events);
      setRemoteSounds(merged.soundSystems);
      setRemoteOrganizers(merged.organizers);
      setRemoteVenues(merged.venues);
      setLastSyncedAt(merged.syncedAt);
      setSyncError(null);

      AsyncStorage.setItem(STORAGE_WP_CACHE_KEY, JSON.stringify(merged)).catch(() => {});
    } catch (err) {
      if (!mountedRef.current) return;
      const message =
        err instanceof Error ? err.message : 'Unable to refresh live listings from DancehallEvents.com';
      setSyncError(message);
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
        if (asRefresh) {
          setIsRefreshing(false);
        }
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    (async () => {
      try {
        const [rawEvents, rawSaved, rawPlan, rawCache] = await Promise.all([
          AsyncStorage.getItem(STORAGE_EVENTS_KEY),
          AsyncStorage.getItem(STORAGE_SAVED_KEY),
          AsyncStorage.getItem(STORAGE_PLAN_KEY),
          AsyncStorage.getItem(STORAGE_WP_CACHE_KEY),
        ]);
        if (!mountedRef.current) return;

        if (rawEvents) {
          const parsed = JSON.parse(rawEvents) as DancehallEvent[];
          if (Array.isArray(parsed)) setCustomEvents(parsed);
        }
        if (rawSaved) {
          const parsed = JSON.parse(rawSaved) as string[];
          if (Array.isArray(parsed)) setSavedIds(parsed);
        }
        if (rawPlan) {
          setSelectedPlanId(rawPlan);
        }
        if (rawCache) {
          const parsed = JSON.parse(rawCache) as Partial<WordPressCatalog>;
          const hydrated: WordPressCatalog = {
            events: Array.isArray(parsed.events) ? parsed.events : [],
            soundSystems: Array.isArray(parsed.soundSystems) ? parsed.soundSystems : [],
            organizers: Array.isArray(parsed.organizers) ? parsed.organizers : [],
            venues: Array.isArray(parsed.venues) ? parsed.venues : [],
            syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : '',
          };
          latestCatalogRef.current = hydrated;
          setRemoteEvents(hydrated.events);
          setRemoteSounds(hydrated.soundSystems);
          setRemoteOrganizers(hydrated.organizers);
          setRemoteVenues(hydrated.venues);
          if (hydrated.syncedAt) {
            setLastSyncedAt(hydrated.syncedAt);
          }
        }
      } catch {
        // Ignore storage read errors gracefully and continue to live sync
      } finally {
        if (mountedRef.current) {
          syncFromWordPress(false);
        }
      }
    })();

    return () => {
      mountedRef.current = false;
    };
  }, [syncFromWordPress]);

  const refreshData = useCallback(async () => {
    await syncFromWordPress(true);
  }, [syncFromWordPress]);

  const events = useMemo(() => {
    const baseEvents = remoteEvents.length > 0 ? remoteEvents : INITIAL_EVENTS;
    return [...customEvents, ...baseEvents];
  }, [customEvents, remoteEvents]);

  const soundSystems = useMemo(
    () => (remoteSounds.length > 0 ? remoteSounds : SOUND_SYSTEMS),
    [remoteSounds]
  );

  const organizers = useMemo(
    () => (remoteOrganizers.length > 0 ? remoteOrganizers : ORGANIZERS),
    [remoteOrganizers]
  );

  const venues = useMemo(
    () => (remoteVenues.length > 0 ? remoteVenues : VENUES),
    [remoteVenues]
  );

  const addEvent = useCallback((draft: Omit<DancehallEvent, 'id'>): DancehallEvent => {
    const created: DancehallEvent = {
      ...draft,
      id: `evt-custom-${Date.now()}`,
    };
    setCustomEvents((prev) => {
      const next = [created, ...prev];
      AsyncStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    return created;
  }, []);

  const toggleSave = useCallback((eventId: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(eventId);
      const next = exists ? prev.filter((id) => id !== eventId) : [...prev, eventId];
      AsyncStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const isSaved = useCallback((eventId: string) => savedIds.includes(eventId), [savedIds]);

  const selectPlan = useCallback((planId: string) => {
    setSelectedPlanId(planId);
    AsyncStorage.setItem(STORAGE_PLAN_KEY, planId).catch(() => {});
  }, []);

  const getEventById = useCallback(
    (id: string) => events.find((ev) => ev.id === id),
    [events]
  );

  const value = useMemo<EventsContextValue>(
    () => ({
      events,
      soundSystems,
      organizers,
      venues,
      savedIds,
      selectedPlanId,
      regionSearch,
      isLoading,
      isRefreshing,
      lastSyncedAt,
      syncError,
      setRegionSearch,
      refreshData,
      addEvent,
      toggleSave,
      isSaved,
      selectPlan,
      getEventById,
    }),
    [
      events,
      soundSystems,
      organizers,
      venues,
      savedIds,
      selectedPlanId,
      regionSearch,
      isLoading,
      isRefreshing,
      lastSyncedAt,
      syncError,
      refreshData,
      addEvent,
      toggleSave,
      isSaved,
      selectPlan,
      getEventById,
    ]
  );

  return <EventsContext.Provider value={value}>{children}</EventsContext.Provider>;
}

export function useEvents() {
  const ctx = useContext(EventsContext);
  if (!ctx) {
    throw new Error('useEvents must be used within an EventsProvider');
  }
  return ctx;
}
