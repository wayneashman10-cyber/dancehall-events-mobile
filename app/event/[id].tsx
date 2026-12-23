import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ImageBackground,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_SHADOW, FLYER_GRADIENTS, THEME } from '@/constants/theme';
import { useEvents } from '@/context/EventsContext';
import { DancehallEvent } from '@/types/events';

function MiniEventSlide({
  item,
  onPress,
}: {
  item: DancehallEvent;
  onPress: () => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const colors = FLYER_GRADIENTS[item.styleClass] ?? FLYER_GRADIENTS.default;
  const showImg = Boolean(item.flyerImage) && !imgErr;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.miniCard, pressed && { opacity: 0.92 }]}
      accessibilityRole="button"
    >
      {showImg ? (
        <ImageBackground
          source={{ uri: item.flyerImage }}
          resizeMode="cover"
          style={styles.miniFlyerBg}
          onError={() => setImgErr(true)}
        >
          <LinearGradient
            colors={['rgba(15, 23, 42, 0.25)', 'rgba(15, 23, 42, 0.82)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.miniFlyer}
          >
            {item.featured ? (
              <View style={styles.miniFeatBadge}>
                <Text style={styles.miniFeatText}>FEATURED</Text>
              </View>
            ) : (
              <View />
            )}
            <Text style={styles.miniHeadline} numberOfLines={2}>
              {item.flyerHeadline}
            </Text>
          </LinearGradient>
        </ImageBackground>
      ) : (
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.miniFlyer}
        >
          {item.featured ? (
            <View style={styles.miniFeatBadge}>
              <Text style={styles.miniFeatText}>FEATURED</Text>
            </View>
          ) : (
            <View />
          )}
          <Text style={styles.miniHeadline} numberOfLines={2}>
            {item.flyerHeadline}
          </Text>
        </LinearGradient>
      )}
      <View style={styles.miniBody}>
        <Text style={styles.miniTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.miniMeta} numberOfLines={1}>
          {item.dateLabel}
        </Text>
        <Text style={styles.miniMeta} numberOfLines={1}>
          {item.location}
        </Text>
      </View>
    </Pressable>
  );
}

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { events, soundSystems, organizers, getEventById, isSaved, toggleSave } = useEvents();

  const [rsvped, setRsvped] = useState(false);
  const [imageError, setImageError] = useState(false);

  const event = id ? getEventById(id) : undefined;

  useEffect(() => {
    setImageError(false);
  }, [event?.flyerImage]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const matchedOrganizer = useMemo(() => {
    if (!event) return undefined;
    if (event.organizerWpId !== undefined) {
      const byId = organizers.find((o) => o.wpId === event.organizerWpId);
      if (byId) return byId;
    }
    const orgLower = event.organizer.trim().toLowerCase();
    return organizers.find((o) => o.name.trim().toLowerCase() === orgLower);
  }, [event, organizers]);

  const matchedSound = useMemo(() => {
    if (!event) return undefined;
    if (event.soundWpIds && event.soundWpIds.length > 0) {
      const byId = soundSystems.find(
        (s) => s.wpId !== undefined && event.soundWpIds!.includes(s.wpId)
      );
      if (byId) return byId;
    }
    const soundLower = event.sound.trim().toLowerCase();
    return soundSystems.find((s) =>
      soundLower.includes(s.name.split('/')[0].trim().toLowerCase())
    );
  }, [event, soundSystems]);

  const moreFromOrganizer = useMemo(() => {
    if (!event) return [];
    const orgNameLower = event.organizer.trim().toLowerCase();
    return events
      .filter((ev) => {
        if (ev.id === event.id) return false;
        if (event.organizerWpId !== undefined && ev.organizerWpId !== undefined) {
          return ev.organizerWpId === event.organizerWpId;
        }
        return orgNameLower.length > 0 && ev.organizer.trim().toLowerCase() === orgNameLower;
      })
      .slice(0, 8);
  }, [events, event]);

  const relatedFeaturedEvents = useMemo(() => {
    if (!event) return [];
    const orgIds = new Set(moreFromOrganizer.map((e) => e.id));
    const candidates = events.filter(
      (ev) => ev.id !== event.id && ev.featured && !orgIds.has(ev.id)
    );
    const ranked = [...candidates].sort((a, b) => {
      const aScore =
        (a.country === event.country ? 2 : 0) + (a.category === event.category ? 1 : 0);
      const bScore =
        (b.country === event.country ? 2 : 0) + (b.category === event.category ? 1 : 0);
      return bScore - aScore;
    });
    return ranked.slice(0, 8);
  }, [events, event, moreFromOrganizer]);

  if (!event) {
    return (
      <View style={[styles.missingWrap, { paddingTop: insets.top + 24 }]}>
        <Ionicons name="alert-circle-outline" size={40} color={THEME.muted} />
        <Text style={styles.missingTitle}>Event Not Found</Text>
        <Text style={styles.missingSub}>This listing may have expired or been removed.</Text>
        <Pressable onPress={handleBack} style={styles.backFallbackBtn}>
          <Text style={styles.backFallbackText}>Back to Events</Text>
        </Pressable>
      </View>
    );
  }

  const saved = isSaved(event.id);
  const colors = FLYER_GRADIENTS[event.styleClass] ?? FLYER_GRADIENTS.default;
  const showFlyerImage = Boolean(event.flyerImage) && !imageError;

  const handleShare = async () => {
    try {
      const linkSuffix = event.url ? ` ${event.url}` : '';
      await Share.share({
        message: `${event.title} — ${event.dateLabel} at ${event.venueName}, ${event.location}. Music by ${event.sound}. Found on DancehallEvents.com!${linkSuffix}`,
      });
    } catch {
      // Ignore share cancellation
    }
  };

  const handleRsvp = () => {
    setRsvped((prev) => {
      const next = !prev;
      if (next) {
        Alert.alert(
          'You’re on the List!',
          `RSVP confirmed for ${event.title} (${event.dateLabel}). Entry: ${event.price}.`
        );
      }
      return next;
    });
  };

  const heroContent = (
    <>
      <View style={styles.heroNav}>
        <Pressable
          onPress={handleBack}
          style={styles.circleBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color="#ffffff" />
        </Pressable>

        <View style={styles.heroNavRight}>
          <Pressable
            onPress={handleShare}
            style={styles.circleBtn}
            accessibilityLabel="Share event"
          >
            <Ionicons name="share-outline" size={20} color="#ffffff" />
          </Pressable>
          <Pressable
            onPress={() => toggleSave(event.id)}
            style={styles.circleBtn}
            accessibilityLabel={saved ? 'Unsave event' : 'Save event'}
          >
            <Ionicons
              name={saved ? 'heart' : 'heart-outline'}
              size={20}
              color={saved ? '#ef4444' : '#ffffff'}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.heroBottom}>
        <View style={styles.badgeRow}>
          <View style={styles.catBadge}>
            <Text style={styles.catText}>{event.category}</Text>
          </View>
          {event.featured ? (
            <View style={styles.featBadge}>
              <Text style={styles.featText}>FEATURED</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.flyerHeadline}>{event.flyerHeadline}</Text>
      </View>
    </>
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Flyer Hero */}
        {showFlyerImage ? (
          <ImageBackground
            source={{ uri: event.flyerImage }}
            resizeMode="cover"
            style={styles.heroFlyerBg}
            onError={() => setImageError(true)}
          >
            <LinearGradient
              colors={['rgba(15, 23, 42, 0.45)', 'rgba(15, 23, 42, 0.18)', 'rgba(15, 23, 42, 0.85)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={[styles.heroFlyer, { paddingTop: Math.max(insets.top, 14) + 8 }]}
            >
              {heroContent}
            </LinearGradient>
          </ImageBackground>
        ) : (
          <LinearGradient
            colors={colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.heroFlyer, { paddingTop: Math.max(insets.top, 14) + 8 }]}
          >
            {heroContent}
          </LinearGradient>
        )}

        {/* Main Content */}
        <View style={styles.body}>
          <Text style={styles.eventTitle}>{event.title}</Text>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={[styles.iconBox, { backgroundColor: THEME.redSoft }]}>
                <Ionicons name="calendar" size={18} color={THEME.red} />
              </View>
              <View style={styles.infoTextWrap}>
                <Text style={styles.infoLabel}>DATE & TIME</Text>
                <Text style={styles.infoValue}>{event.dateLabel}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={[styles.iconBox, { backgroundColor: THEME.greenSoft }]}>
                <Ionicons name="location" size={18} color={THEME.green} />
              </View>
              <View style={styles.infoTextWrap}>
                <Text style={styles.infoLabel}>VENUE & LOCATION</Text>
                <Text style={styles.infoValue}>{event.venueName}</Text>
                <Text style={styles.infoSub}>{event.location}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={[styles.iconBox, { backgroundColor: THEME.goldSoft }]}>
                <Ionicons name="cash" size={18} color="#b45309" />
              </View>
              <View style={styles.infoTextWrap}>
                <Text style={styles.infoLabel}>ADMISSION</Text>
                <Text style={[styles.infoValue, { color: THEME.green }]}>{event.price}</Text>
              </View>
            </View>
          </View>

          {/* Linked Entities */}
          <Text style={styles.blockHeading}>LINEUP & PROMOTER</Text>
          <View style={styles.entitiesGrid}>
            <Pressable
              onPress={() =>
                matchedSound
                  ? router.push({ pathname: '/sound/[id]', params: { id: matchedSound.id } })
                  : router.navigate('/sounds')
              }
              style={({ pressed }) => [styles.entityCard, pressed && { opacity: 0.88 }]}
            >
              <Ionicons name="volume-high" size={18} color={THEME.red} />
              <Text style={styles.entityCardLabel}>SOUND SYSTEM</Text>
              <Text style={styles.entityCardValue}>{event.sound}</Text>
            </Pressable>

            <Pressable
              onPress={() =>
                matchedOrganizer
                  ? router.push({ pathname: '/organizer/[id]', params: { id: matchedOrganizer.id } })
                  : router.navigate('/organizers')
              }
              style={({ pressed }) => [styles.entityCard, pressed && { opacity: 0.88 }]}
            >
              <Ionicons name="ticket" size={18} color={THEME.green} />
              <Text style={styles.entityCardLabel}>ORGANIZER</Text>
              <Text style={styles.entityCardValue}>{event.organizer}</Text>
            </Pressable>
          </View>

          {/* Description */}
          <Text style={styles.blockHeading}>ABOUT THIS EVENT</Text>
          <View style={styles.descCard}>
            <Text style={styles.descText}>{event.description}</Text>

            {event.ageLimit || event.dressCode ? (
              <View style={styles.metaChips}>
                {event.ageLimit ? (
                  <View style={styles.metaChip}>
                    <Ionicons name="id-card-outline" size={13} color={THEME.inkSecondary} />
                    <Text style={styles.metaChipText}>{event.ageLimit}</Text>
                  </View>
                ) : null}
                {event.dressCode ? (
                  <View style={styles.metaChip}>
                    <Ionicons name="shirt-outline" size={13} color={THEME.inkSecondary} />
                    <Text style={styles.metaChipText}>{event.dressCode}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* More Events from This Organizer */}
          {moreFromOrganizer.length > 0 ? (
            <View style={styles.relatedSection}>
              <Text style={styles.blockHeading}>
                MORE EVENTS FROM {event.organizer.toUpperCase()}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.miniStrip}
              >
                {moreFromOrganizer.map((item) => (
                  <MiniEventSlide
                    key={item.id}
                    item={item}
                    onPress={() =>
                      router.push({ pathname: '/event/[id]', params: { id: item.id } })
                    }
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Related Featured Events */}
          {relatedFeaturedEvents.length > 0 ? (
            <View style={styles.relatedSection}>
              <Text style={styles.blockHeading}>RELATED FEATURED EVENTS</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.miniStrip}
              >
                {relatedFeaturedEvents.map((item) => (
                  <MiniEventSlide
                    key={item.id}
                    item={item}
                    onPress={() =>
                      router.push({ pathname: '/event/[id]', params: { id: item.id } })
                    }
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Bottom Sticky Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View>
          <Text style={styles.bottomLabel}>Entry</Text>
          <Text style={styles.bottomPrice}>{event.price}</Text>
        </View>

        <Pressable
          onPress={handleRsvp}
          style={({ pressed }) => [
            styles.rsvpBtn,
            rsvped && styles.rsvpBtnActive,
            pressed && { opacity: 0.9 },
          ]}
        >
          <Ionicons
            name={rsvped ? 'checkmark-circle' : 'ticket-outline'}
            size={18}
            color="#ffffff"
          />
          <Text style={styles.rsvpText}>{rsvped ? 'Going • Saved' : 'RSVP / Get Tickets'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  heroFlyerBg: {
    width: '100%',
    backgroundColor: THEME.ink,
  },
  heroFlyer: {
    minHeight: 270,
    paddingHorizontal: 16,
    paddingBottom: 22,
    justifyContent: 'space-between',
  },
  heroNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroNavRight: {
    flexDirection: 'row',
    gap: 10,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBottom: {
    gap: 10,
    marginTop: 32,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  catBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  catText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  featBadge: {
    backgroundColor: THEME.gold,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  featText: {
    color: '#111827',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  flyerHeadline: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 32,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  eventTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: THEME.ink,
    lineHeight: 28,
    marginBottom: 14,
  },
  infoCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    gap: 12,
    ...CARD_SHADOW,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextWrap: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: THEME.subtle,
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.ink,
    marginTop: 1,
  },
  infoSub: {
    fontSize: 13,
    color: THEME.muted,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: THEME.surfaceMuted,
  },
  blockHeading: {
    fontSize: 12,
    fontWeight: '900',
    color: THEME.muted,
    letterSpacing: 0.6,
    marginTop: 22,
    marginBottom: 10,
  },
  entitiesGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  entityCard: {
    flex: 1,
    backgroundColor: THEME.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    gap: 4,
    ...CARD_SHADOW,
  },
  entityCardLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: THEME.subtle,
    marginTop: 4,
  },
  entityCardValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: THEME.ink,
    lineHeight: 18,
  },
  descCard: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 15,
    gap: 12,
  },
  descText: {
    fontSize: 14,
    color: THEME.inkSecondary,
    lineHeight: 21,
  },
  metaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  metaChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkSecondary,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: THEME.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  bottomLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.subtle,
  },
  bottomPrice: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.green,
  },
  rsvpBtn: {
    flex: 1,
    maxWidth: 230,
    backgroundColor: THEME.red,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  rsvpBtnActive: {
    backgroundColor: THEME.green,
  },
  rsvpText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  missingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
    backgroundColor: THEME.bg,
  },
  missingTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.ink,
  },
  missingSub: {
    fontSize: 14,
    color: THEME.muted,
    textAlign: 'center',
  },
  backFallbackBtn: {
    marginTop: 8,
    backgroundColor: THEME.ink,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  backFallbackText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  relatedSection: {
    marginTop: 4,
  },
  miniStrip: {
    gap: 12,
    paddingRight: 8,
  },
  miniCard: {
    width: 210,
    backgroundColor: THEME.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },
  miniFlyerBg: {
    width: '100%',
    backgroundColor: THEME.ink,
  },
  miniFlyer: {
    height: 112,
    padding: 10,
    justifyContent: 'space-between',
  },
  miniFeatBadge: {
    alignSelf: 'flex-start',
    backgroundColor: THEME.gold,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  miniFeatText: {
    color: '#111827',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  miniHeadline: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '900',
    lineHeight: 16,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  miniBody: {
    padding: 10,
    gap: 3,
  },
  miniTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.ink,
    lineHeight: 17,
  },
  miniMeta: {
    fontSize: 11.5,
    color: THEME.muted,
    fontWeight: '600',
  },
});
