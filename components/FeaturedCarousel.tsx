import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dimensions,
  ImageBackground,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { CARD_SHADOW, FLYER_GRADIENTS, THEME } from '@/constants/theme';
import { DancehallEvent } from '@/types/events';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_WIDTH = Math.min(SCREEN_WIDTH - 48, 340);
const CARD_GAP = 12;
const SNAP_INTERVAL = CARD_WIDTH + CARD_GAP;

interface FeaturedCarouselProps {
  events: DancehallEvent[];
  onPressEvent: (event: DancehallEvent) => void;
}

const FeaturedSlide = memo(function FeaturedSlide({
  event,
  onPressEvent,
}: {
  event: DancehallEvent;
  onPressEvent: (event: DancehallEvent) => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const colors = FLYER_GRADIENTS[event.styleClass] ?? FLYER_GRADIENTS.default;
  const slideImageUri = event.flyerThumb ?? event.flyerImage;

  useEffect(() => {
    setImgErr(false);
  }, [slideImageUri]);

  const handlePress = useCallback(() => {
    onPressEvent(event);
  }, [onPressEvent, event]);

  const showImg = Boolean(slideImageUri) && !imgErr;

  const content = (
    <>
      <View style={styles.topRow}>
        <View style={styles.featuredPill}>
          <Ionicons name="star" size={11} color="#111827" />
          <Text style={styles.featuredPillText}>FEATURED</Text>
        </View>
        <View style={styles.catPill}>
          <Text style={styles.catPillText}>{event.category}</Text>
        </View>
      </View>

      <View style={styles.bottomBlock}>
        <Text style={styles.slideTitle} numberOfLines={2}>
          {event.title}
        </Text>
        <View style={styles.metaLine}>
          <Ionicons name="calendar-outline" size={12} color="#e2e8f0" />
          <Text style={styles.metaText} numberOfLines={1}>
            {event.dateLabel}
          </Text>
        </View>
        <View style={styles.metaLine}>
          <Ionicons name="location-outline" size={12} color="#e2e8f0" />
          <Text style={styles.metaText} numberOfLines={1}>
            {event.venueName} • {event.location}
          </Text>
        </View>
        <View style={styles.footerRow}>
          <Text style={styles.priceBadge}>{event.price}</Text>
          <View style={styles.cta}>
            <Text style={styles.ctaText}>View Flyer</Text>
            <Ionicons name="arrow-forward" size={13} color="#ffffff" />
          </View>
        </View>
      </View>
    </>
  );

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [styles.slideCard, pressed && { opacity: 0.94 }]}
      accessibilityRole="button"
      accessibilityLabel={`Featured event: ${event.title}`}
    >
      {showImg ? (
        <ImageBackground
          source={{ uri: slideImageUri }}
          resizeMode="cover"
          style={styles.slideBg}
          onError={() => setImgErr(true)}
        >
          <LinearGradient
            colors={['rgba(15, 23, 42, 0.32)', 'rgba(15, 23, 42, 0.25)', 'rgba(15, 23, 42, 0.9)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.slideInner}
          >
            {content}
          </LinearGradient>
        </ImageBackground>
      ) : (
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.slideInner}
        >
          {content}
        </LinearGradient>
      )}
    </Pressable>
  );
});

export const FeaturedCarousel = memo(function FeaturedCarousel({
  events,
  onPressEvent,
}: FeaturedCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const slides = useMemo(() => events.slice(0, 12), [events]);

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const idx = Math.round(offsetX / SNAP_INTERVAL);
      if (idx >= 0 && idx < slides.length) {
        setActiveIndex((prev) => (prev === idx ? prev : idx));
      }
    },
    [slides.length]
  );

  if (slides.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="flame" size={16} color={THEME.red} />
          <Text style={styles.sectionTitle}>FEATURED SPOTLIGHT</Text>
        </View>
        <Text style={styles.countText}>
          {Math.min(activeIndex + 1, slides.length)} / {slides.length}
        </Text>
      </View>

      <ScrollView
        horizontal
        nestedScrollEnabled={true}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={SNAP_INTERVAL}
        snapToAlignment="start"
        contentContainerStyle={styles.scrollContent}
        onMomentumScrollEnd={handleMomentumScrollEnd}
      >
        {slides.map((ev) => (
          <FeaturedSlide key={ev.id} event={ev} onPressEvent={onPressEvent} />
        ))}
      </ScrollView>

      {slides.length > 1 ? (
        <View style={styles.dotsRow}>
          {slides.slice(0, 8).map((ev, i) => (
            <View
              key={ev.id}
              style={[styles.dot, i === activeIndex % 8 && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    marginTop: 18,
  },
  headerRow: {
    paddingHorizontal: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: THEME.ink,
    letterSpacing: 0.5,
  },
  countText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.muted,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: CARD_GAP,
  },
  slideCard: {
    width: CARD_WIDTH,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: THEME.ink,
    ...CARD_SHADOW,
  },
  slideBg: {
    width: '100%',
  },
  slideInner: {
    height: 210,
    padding: 14,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  featuredPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.gold,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  featuredPillText: {
    color: '#111827',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  catPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  catPillText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  bottomBlock: {
    gap: 4,
  },
  slideTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 22,
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  footerRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceBadge: {
    color: '#86efac',
    fontSize: 13.5,
    fontWeight: '900',
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.red,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  ctaText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
  },
  dotsRow: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.borderStrong,
  },
  dotActive: {
    width: 18,
    backgroundColor: THEME.red,
  },
});
