import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { INITIAL_EVENTS } from '@/data/seedData';
import { DancehallEvent } from '@/types/events';

const STORAGE_EVENTS_KEY = '@dancehallevents:custom_events_v1';
const STORAGE_SAVED_KEY = '@dancehallevents:saved_ids_v1';
const STORAGE_PLAN_KEY = '@dancehallevents:selected_plan_v1';

interface EventsContextValue {
  events: DancehallEvent[];
  savedIds: string[];
  selectedPlanId: string | null;
  regionSearch: string;
  setRegionSearch: (value: string) => void;
  addEvent: (event: Omit<DancehallEvent, 'id'>) => DancehallEvent;
  toggleSave: (eventId: string) => void;
  isSaved: (eventId: string) => boolean;
  selectPlan: (planId: string) => void;
  getEventById: (id: string) => DancehallEvent | undefined;
}

const EventsContext = createContext<EventsContextValue | undefined>(undefined);

export function EventsProvider({ children }: { children: React.ReactNode }) {
  const [customEvents, setCustomEvents] = useState<DancehallEvent[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [regionSearch, setRegionSearch] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [rawEvents, rawSaved, rawPlan] = await Promise.all([
          AsyncStorage.getItem(STORAGE_EVENTS_KEY),
          AsyncStorage.getItem(STORAGE_SAVED_KEY),
          AsyncStorage.getItem(STORAGE_PLAN_KEY),
        ]);
        if (!mounted) return;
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
      } catch {
        // Ignore storage errors gracefully in demo mode
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const events = useMemo(() => [...customEvents, ...INITIAL_EVENTS], [customEvents]);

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
      savedIds,
      selectedPlanId,
      regionSearch,
      setRegionSearch,
      addEvent,
      toggleSave,
      isSaved,
      selectPlan,
      getEventById,
    }),
    [
      events,
      savedIds,
      selectedPlanId,
      regionSearch,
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
