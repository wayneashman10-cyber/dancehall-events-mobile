import React, { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { EntityProfileView, ProfileDetailRow } from '@/components/EntityProfileView';
import { useEvents } from '@/context/EventsContext';

export default function OrganizerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organizers, events } = useEvents();

  const organizer = useMemo(
    () => organizers.find((o) => o.id === id),
    [organizers, id]
  );

  const associatedEvents = useMemo(() => {
    if (!organizer) return [];
    const nameLower = organizer.name.trim().toLowerCase();
    return events.filter((ev) => {
      if (organizer.wpId !== undefined && ev.organizerWpId !== undefined) {
        return ev.organizerWpId === organizer.wpId;
      }
      return ev.organizer.trim().toLowerCase().includes(nameLower);
    });
  }, [organizer, events]);

  const initials = useMemo(() => {
    if (!organizer) return 'DE';
    return (
      organizer.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase() || 'DE'
    );
  }, [organizer]);

  const detailRows = useMemo<ProfileDetailRow[]>(() => {
    if (!organizer) return [];
    return [
      { icon: 'location-outline', label: 'Region', value: organizer.region },
      { icon: 'sparkles-outline', label: 'Event Focus', value: organizer.focus },
    ];
  }, [organizer]);

  return (
    <EntityProfileView
      entityLabel="ORGANIZER"
      fallbackTab="/organizers"
      found={Boolean(organizer)}
      notFoundTitle="Organizer Profile Not Found"
      name={organizer?.name ?? ''}
      subtitle={organizer?.region ?? ''}
      country={organizer?.country ?? 'US'}
      verified={organizer?.verified}
      badgeText={organizer?.focus}
      imageUrl={organizer?.imageUrl}
      accentStyle="alt-2"
      initials={initials}
      bio={organizer?.fullBio || organizer?.bio || ''}
      detailRows={detailRows}
      links={
        organizer
          ? {
              url: organizer.url,
              website: organizer.website,
              instagram: organizer.instagram,
              facebook: organizer.facebook,
              email: organizer.email,
              phone: organizer.phone,
            }
          : undefined
      }
      associatedEvents={associatedEvents}
    />
  );
}
