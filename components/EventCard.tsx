import React, { memo, useCallback, useEffect, useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { CARD_SHADOW, FLYER_GRADIENTS, THEME } from '@/constants/theme';
import { DancehallEvent } from '@/types/events';

interface EventCardProps {
  event: DancehallEvent;
  saved: boolean;
  onPress: (eventId: string) => void;
  onToggleSave: (eventId: string) => void;
}

export const EventCard = memo(function EventCard({
  event,
  saved,
  onPress,
  onToggleSave,
}: EventCardProps) {
  const [imageError, setImageError] = useState(false);
  const colors = FLYER_GRADIENTS[event.styleClass] ?? FLYER_GRADIENTS.default;
  const cardImageUri = event.flyerThumb ?? event.flyerImage;

  useEffect(() => {
    setImageError(false);
  }, [cardImageUri]);

  const handlePress = useCallback(() => {
    onPress(event.id);
  }, [onPress, event.id]);

  const handleToggleSave = useCallback(
    (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onToggleSave(event.id);
    },
    [onToggleSave, event.id]
  );

  const showFlyerImage = Boolean(cardImageUri) && !imageError;

  const flyerOverlay = (
    <>
      <View style={styles.topRow}>
        <View style={styles.catBadge}>
          <Text style={styles.catBadgeText}>{event.category}</Text>
        </View>

        <View style={styles.topRight}>
          {event.featured ? (
            <View style={styles.featuredBadge}>
              <Text style={styles.featuredText}>FEATURED</Text>
            </View>
          ) : null}
          <Pressable
            onPress={handleToggleSave}
            hitSlop={8}
            style={styles.heartBtn}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove from saved events' : 'Save event'}
          >
            <Ionicons
              name={saved ? 'heart' : 'heart-outline'}
              size={18}
              color={saved ? '#ef4444' : '#ffffff'}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.flyerFooter}>
        <Text style={styles.flyerHeadline} numberOfLines={2}>
          {event.flyerHeadline}
        </Text>
      </View>
    </>
  );

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`View details for ${event.title}`}
    >
      {showFlyerImage ? (
        <ImageBackground
          source={{ uri: cardImageUri }}
          resizeMode="cover"
          style={styles.flyerImageWrap}
          onError={() => setImageError(true)}
        >
          <LinearGradient
            colors={['rgba(15, 23, 42, 0.35)', 'rgba(15, 23, 42, 0.12)', 'rgba(15, 23, 42, 0.78)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.flyer}
          >
            {flyerOverlay}
          </LinearGradient>
        </ImageBackground>
      ) : (
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.flyer}
        >
          {flyerOverlay}
        </LinearGradient>
      )}

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>

        <View style={styles.metaGroup}>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={14} color={THEME.muted} />
            <Text style={styles.metaText}>{event.dateLabel}</Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={14} color={THEME.muted} />
            <Text style={styles.metaText} numberOfLines={1}>
              {event.location}
            </Text>
          </View>
        </View>

        <View style={styles.entityRow}>
          <View style={styles.entityPill}>
            <Ionicons name="volume-high-outline" size={12} color={THEME.inkSecondary} />
            <Text style={styles.entityText} numberOfLines={1}>
              {event.sound}
            </Text>
          </View>
          <View style={styles.entityPill}>
            <Ionicons name="ticket-outline" size={12} color={THEME.inkSecondary} />
            <Text style={styles.entityText} numberOfLines={1}>
              {event.organizer}
            </Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.price}>{event.price}</Text>
          <View style={styles.ctaRow}>
            <Text style={styles.ctaText}>View Details</Text>
            <Ionicons name="arrow-forward" size={14} color={THEME.red} />
          </View>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radius,
    borderWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },
  cardPressed: {
    opacity: 0.96,
    transform: [{ scale: 0.992 }],
  },
  flyerImageWrap: {
    width: '100%',
    backgroundColor: THEME.ink,
  },
  flyer: {
    height: 168,
    padding: 14,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  catBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  featuredBadge: {
    backgroundColor: THEME.gold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  featuredText: {
    color: '#111827',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heartBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flyerFooter: {
    justifyContent: 'flex-end',
  },
  flyerHeadline: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '900',
    lineHeight: 24,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  body: {
    padding: 14,
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
    lineHeight: 21,
  },
  metaGroup: {
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12.5,
    color: THEME.muted,
    fontWeight: '500',
    flex: 1,
  },
  entityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  entityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    maxWidth: '100%',
  },
  entityText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.inkSecondary,
  },
  footer: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {
    fontSize: 15,
    fontWeight: '900',
    color: THEME.green,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ctaText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: THEME.red,
  },
});
