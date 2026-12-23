import React, { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { EntityProfileView, ProfileDetailRow } from '@/components/EntityProfileView';
import { useEvents } from '@/context/EventsContext';

export default function SoundSystemProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { soundSystems, events } = useEvents();

  const sound = useMemo(
    () => soundSystems.find((s) => s.id === id),
    [soundSystems, id]
  );

  const associatedEvents = useMemo(() => {
    if (!sound) return [];
    const primaryToken = sound.name.split('/')[0].trim().toLowerCase();
    return events.filter((ev) => {
      if (sound.wpId !== undefined && ev.soundWpIds?.includes(sound.wpId)) {
        return true;
      }
      return ev.sound.toLowerCase().includes(primaryToken);
    });
  }, [sound, events]);

  const detailRows = useMemo<ProfileDetailRow[]>(() => {
    if (!sound) return [];
    return [
      { icon: 'location-outline', label: 'Origin', value: sound.origin },
      { icon: 'disc-outline', label: 'Selectors & Crew', value: sound.selectors },
      { icon: 'musical-notes-outline', label: 'Specialty', value: sound.specialty },
    ];
  }, [sound]);

  return (
    <EntityProfileView
      entityLabel="SOUND SYSTEM"
      fallbackTab="/sounds"
      found={Boolean(sound)}
      notFoundTitle="Sound System Profile Not Found"
      name={sound?.name ?? ''}
      subtitle={sound?.origin ?? ''}
      country={sound?.country ?? 'US'}
      verified={sound?.verified}
      badgeText={sound?.specialty}
      imageUrl={sound?.imageUrl}
      accentStyle={sound?.accentStyle ?? 'default'}
      heroIcon="volume-high"
      bio={sound?.fullBio || sound?.bio || ''}
      detailRows={detailRows}
      links={
        sound
          ? {
              url: sound.url,
              website: sound.website,
              instagram: sound.instagram,
              facebook: sound.facebook,
              email: sound.email,
              phone: sound.phone,
            }
          : undefined
      }
      associatedEvents={associatedEvents}
    />
  );
}
