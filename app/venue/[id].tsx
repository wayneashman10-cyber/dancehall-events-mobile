import React, { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { EntityProfileView, ProfileDetailRow } from '@/components/EntityProfileView';
import { useEvents } from '@/context/EventsContext';

export default function VenueProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { venues, events } = useEvents();

  const venue = useMemo(() => venues.find((v) => v.id === id), [venues, id]);

  const associatedEvents = useMemo(() => {
    if (!venue) return [];
    const nameLower = venue.name.trim().toLowerCase();
    return events.filter((ev) => {
      if (ev.venueId && ev.venueId === venue.id) return true;
      if (venue.wpId !== undefined && ev.venueWpId !== undefined) {
        return ev.venueWpId === venue.wpId;
      }
      return ev.venueName.trim().toLowerCase() === nameLower;
    });
  }, [venue, events]);

  const detailRows = useMemo<ProfileDetailRow[]>(() => {
    if (!venue) return [];
    const rows: ProfileDetailRow[] = [
      { icon: 'location-outline', label: 'City / Area', value: venue.city },
    ];
    if (venue.address && venue.address !== venue.city) {
      rows.push({ icon: 'map-outline', label: 'Address', value: venue.address });
    }
    if (venue.capacity) {
      rows.push({ icon: 'people-outline', label: 'Capacity', value: venue.capacity });
    }
    return rows;
  }, [venue]);

  return (
    <EntityProfileView
      entityLabel="VENUE"
      fallbackTab="/venues"
      found={Boolean(venue)}
      notFoundTitle="Venue Profile Not Found"
      name={venue?.name ?? ''}
      subtitle={venue?.city ?? ''}
      country={venue?.country ?? 'US'}
      badgeText={venue?.capacity}
      tags={venue?.vibeTags}
      imageUrl={venue?.imageUrl}
      accentStyle="alt-3"
      heroIcon="location"
      bio={venue?.fullBio || venue?.description || ''}
      detailRows={detailRows}
      links={
        venue
          ? {
              url: venue.url,
              website: venue.website,
              instagram: venue.instagram,
              facebook: venue.facebook,
              email: venue.email,
              phone: venue.phone,
            }
          : undefined
      }
      associatedEvents={associatedEvents}
    />
  );
}
