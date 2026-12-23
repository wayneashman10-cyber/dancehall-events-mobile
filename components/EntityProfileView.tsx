import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ImageBackground,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_SHADOW, FLYER_GRADIENTS, THEME } from '@/constants/theme';
import { DancehallEvent, FlyerStyle } from '@/types/events';

export interface ProfileDetailRow {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}

export interface ProfileLinks {
  url?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  email?: string;
  phone?: string;
}

export interface EntityProfileViewProps {
  entityLabel: 'ORGANIZER' | 'VENUE' | 'SOUND SYSTEM';
  fallbackTab: '/organizers' | '/venues' | '/sounds';
  found: boolean;
  notFoundTitle: string;
  name: string;
  subtitle: string;
  country: string;
  verified?: boolean;
  badgeText?: string;
  imageUrl?: string;
  accentStyle?: FlyerStyle;
  initials?: string;
  heroIcon?: keyof typeof Ionicons.glyphMap;
  bio: string;
  detailRows: ProfileDetailRow[];
  tags?: string[];
  links?: ProfileLinks;
  associatedEvents: DancehallEvent[];
}

function normalizeWebUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function normalizeSocialUrl(raw: string, base: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const handle = trimmed.replace(/^@/, '');
  return `${base}${handle}`;
}

function ProfileEventCard({
  event,
  onPress,
}: {
  event: DancehallEvent;
  onPress: (eventId: string) => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const colors = FLYER_GRADIENTS[event.styleClass] ?? FLYER_GRADIENTS.default;
  const thumbUri = event.flyerThumb ?? event.flyerImage;
  const showImg = Boolean(thumbUri) && !imgErr;

  useEffect(() => {
    setImgErr(false);
  }, [thumbUri]);

  return (
    <Pressable
      onPress={() => onPress(event.id)}
      style={({ pressed }) => [styles.eventCard, pressed && styles.eventCardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`Open event ${event.title}`}
    >
      {showImg ? (
        <ImageBackground
          source={{ uri: thumbUri }}
          resizeMode="cover"
          style={styles.eventThumb}
          imageStyle={styles.eventThumbImage}
          onError={() => setImgErr(true)}
        >
          {event.featured ? (
            <View style={styles.miniFeaturedBadge}>
              <Ionicons name="star" size={9} color="#111827" />
            </View>
          ) : null}
        </ImageBackground>
      ) : (
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.eventThumb}
        >
          <Ionicons name="musical-notes" size={20} color="#ffffff" />
        </LinearGradient>
      )}

      <View style={styles.eventInfo}>
        <Text style={styles.eventTitle} numberOfLines={2}>
          {event.title}
        </Text>
        <View style={styles.eventMetaRow}>
          <Ionicons name="calendar-outline" size={12} color={THEME.muted} />
          <Text style={styles.eventMeta} numberOfLines={1}>
            {event.dateLabel}
          </Text>
        </View>
        <View style={styles.eventMetaRow}>
          <Ionicons name="location-outline" size={12} color={THEME.muted} />
          <Text style={styles.eventMeta} numberOfLines={1}>
            {event.venueName} • {event.location}
          </Text>
        </View>
        <View style={styles.eventFoot}>
          <Text style={styles.eventPrice}>{event.price}</Text>
          <View style={styles.eventCta}>
            <Text style={styles.eventCtaText}>View Event</Text>
            <Ionicons name="chevron-forward" size={13} color={THEME.red} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

export function EntityProfileView({
  entityLabel,
  fallbackTab,
  found,
  notFoundTitle,
  name,
  subtitle,
  country,
  verified,
  badgeText,
  imageUrl,
  accentStyle = 'default',
  initials,
  heroIcon = 'musical-notes',
  bio,
  detailRows,
  tags,
  links,
  associatedEvents,
}: EntityProfileViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [heroImgError, setHeroImgError] = useState(false);

  useEffect(() => {
    setHeroImgError(false);
  }, [imageUrl]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallbackTab);
    }
  }, [router, fallbackTab]);

  const handleShare = useCallback(async () => {
    try {
      const urlLine = links?.url ? `\n${links.url}` : '';
      await Share.share({
        message: `${name} — ${subtitle} on DancehallEvents.com${urlLine}`,
      });
    } catch {
      // Ignore share cancellation
    }
  }, [name, subtitle, links?.url]);

  const handleOpenLink = useCallback(async (targetUrl: string) => {
    try {
      const supported = await Linking.canOpenURL(targetUrl);
      if (supported) {
        await Linking.openURL(targetUrl);
      } else {
        Alert.alert('Unable to Open Link', targetUrl);
      }
    } catch {
      Alert.alert('Unable to Open Link', 'Please try again later.');
    }
  }, []);

  const handleOpenEvent = useCallback(
    (eventId: string) => {
      router.push({
        pathname: '/event/[id]',
        params: { id: eventId },
      });
    },
    [router]
  );

  if (!found) {
    return (
      <View style={[styles.notFoundWrap, { paddingTop: Math.max(insets.top, 24) }]}>
        <Ionicons name="alert-circle-outline" size={40} color={THEME.subtle} />
        <Text style={styles.notFoundTitle}>{notFoundTitle}</Text>
        <Text style={styles.notFoundSub}>
          This profile may have been updated or removed during sync.
        </Text>
        <Pressable onPress={handleBack} style={styles.notFoundBtn} accessibilityRole="button">
          <Ionicons name="arrow-back" size={16} color="#ffffff" />
          <Text style={styles.notFoundBtnText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const colors = FLYER_GRADIENTS[accentStyle] ?? FLYER_GRADIENTS.default;
  const showHeroImage = Boolean(imageUrl) && !heroImgError;

  const actionLinks: {
    key: string;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    href: string;
  }[] = [];

  if (links?.website) {
    actionLinks.push({
      key: 'website',
      label: 'Website',
      icon: 'globe-outline',
      href: normalizeWebUrl(links.website),
    });
  }
  if (links?.instagram) {
    actionLinks.push({
      key: 'instagram',
      label: 'Instagram',
      icon: 'logo-instagram',
      href: normalizeSocialUrl(links.instagram, 'https://instagram.com/'),
    });
  }
  if (links?.facebook) {
    actionLinks.push({
      key: 'facebook',
      label: 'Facebook',
      icon: 'logo-facebook',
      href: normalizeSocialUrl(links.facebook, 'https://facebook.com/'),
    });
  }
  if (links?.email) {
    actionLinks.push({
      key: 'email',
      label: 'Email',
      icon: 'mail-outline',
      href: `mailto:${links.email.trim()}`,
    });
  }
  if (links?.phone) {
    actionLinks.push({
      key: 'phone',
      label: 'Call',
      icon: 'call-outline',
      href: `tel:${links.phone.trim()}`,
    });
  }
  if (links?.url) {
    actionLinks.push({
      key: 'dhe-web',
      label: 'DancehallEvents.com',
      icon: 'open-outline',
      href: normalizeWebUrl(links.url),
    });
  }

  const heroOverlay = (
    <>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
        <Pressable
          onPress={handleBack}
          hitSlop={10}
          style={({ pressed }) => [styles.circleBtn, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color="#ffffff" />
        </Pressable>

        <Pressable
          onPress={handleShare}
          hitSlop={10}
          style={({ pressed }) => [styles.circleBtn, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel={`Share ${name}`}
        >
          <Ionicons name="share-outline" size={20} color="#ffffff" />
        </Pressable>
      </View>

      <View style={styles.heroBottom}>
        {!showHeroImage ? (
          <View style={styles.heroEmblem}>
            {initials ? (
              <Text style={styles.heroInitials}>{initials}</Text>
            ) : (
              <Ionicons name={heroIcon} size={26} color={THEME.gold} />
            )}
          </View>
        ) : null}

        <View style={styles.badgesRow}>
          <View style={styles.typePill}>
            <Text style={styles.typePillText}>{entityLabel}</Text>
          </View>
          <View style={styles.countryPill}>
            <Text style={styles.countryPillText}>{country}</Text>
          </View>
          {verified ? (
            <View style={styles.verifiedPill}>
              <Ionicons name="checkmark-circle" size={13} color={THEME.green} />
              <Text style={styles.verifiedPillText}>Verified</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.heroName}>{name}</Text>
        <Text style={styles.heroSubtitle}>{subtitle}</Text>
      </View>
    </>
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {showHeroImage ? (
          <ImageBackground
            source={{ uri: imageUrl }}
            resizeMode="cover"
            style={styles.heroBg}
            onError={() => setHeroImgError(true)}
          >
            <LinearGradient
              colors={['rgba(15, 23, 42, 0.52)', 'rgba(15, 23, 42, 0.35)', 'rgba(15, 23, 42, 0.92)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.heroInner}
            >
              {heroOverlay}
            </LinearGradient>
          </ImageBackground>
        ) : (
          <LinearGradient
            colors={colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroInner}
          >
            {heroOverlay}
          </LinearGradient>
        )}

        <View style={styles.contentWrap}>
          {/* Focus / Capacity / Specialty Badge + Tags */}
          {badgeText || (tags && tags.length > 0) ? (
            <View style={styles.tagsWrap}>
              {badgeText ? (
                <View style={styles.primaryBadge}>
                  <Text style={styles.primaryBadgeText}>{badgeText}</Text>
                </View>
              ) : null}
              {tags?.map((tag) => (
                <View key={tag} style={styles.tagPill}>
                  <Text style={styles.tagPillText}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Key Details Card */}
          {detailRows.length > 0 ? (
            <View style={styles.infoCard}>
              <Text style={styles.cardHeading}>PROFILE DETAILS</Text>
              {detailRows.map((row) => (
                <View key={row.label} style={styles.detailRow}>
                  <View style={styles.detailIconBox}>
                    <Ionicons name={row.icon} size={16} color={THEME.red} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.detailLabel}>{row.label}</Text>
                    <Text style={styles.detailValue}>{row.value}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {/* About / Full Bio */}
          <View style={styles.infoCard}>
            <Text style={styles.cardHeading}>ABOUT</Text>
            <Text style={styles.bioBody}>{bio}</Text>
          </View>

          {/* Links & Contact */}
          {actionLinks.length > 0 ? (
            <View style={styles.infoCard}>
              <Text style={styles.cardHeading}>LINKS & CONTACT</Text>
              <View style={styles.linksRow}>
                {actionLinks.map((item) => (
                  <Pressable
                    key={item.key}
                    onPress={() => handleOpenLink(item.href)}
                    style={({ pressed }) => [styles.linkChip, pressed && { opacity: 0.85 }]}
                    accessibilityRole="link"
                  >
                    <Ionicons name={item.icon} size={15} color={THEME.ink} />
                    <Text style={styles.linkChipText}>{item.label}</Text>
                    <Ionicons name="chevron-forward" size={13} color={THEME.subtle} />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {/* Upcoming Events */}
          <View style={styles.eventsSection}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>UPCOMING EVENTS</Text>
              <Text style={styles.sectionCount}>
                {associatedEvents.length} Event{associatedEvents.length === 1 ? '' : 's'}
              </Text>
            </View>

            {associatedEvents.length === 0 ? (
              <View style={styles.emptyEventsBox}>
                <Ionicons name="calendar-outline" size={28} color={THEME.subtle} />
                <Text style={styles.emptyEventsTitle}>No upcoming events listed yet</Text>
                <Text style={styles.emptyEventsSub}>
                  Check back soon or browse all live dancehall events across the site.
                </Text>
                <Pressable
                  onPress={() => router.navigate('/')}
                  style={({ pressed }) => [styles.browseBtn, pressed && { opacity: 0.9 }]}
                  accessibilityRole="button"
                >
                  <Text style={styles.browseBtnText}>Browse All Events</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.eventsList}>
                {associatedEvents.map((ev) => (
                  <ProfileEventCard key={ev.id} event={ev} onPress={handleOpenEvent} />
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  heroBg: {
    width: '100%',
    backgroundColor: THEME.ink,
  },
  heroInner: {
    minHeight: 250,
    paddingHorizontal: 16,
    paddingBottom: 20,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroBottom: {
    gap: 6,
  },
  heroEmblem: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroInitials: {
    color: THEME.gold,
    fontSize: 20,
    fontWeight: '900',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  typePill: {
    backgroundColor: THEME.red,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typePillText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  countryPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  countryPillText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '800',
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.greenSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedPillText: {
    color: THEME.green,
    fontSize: 10.5,
    fontWeight: '800',
  },
  heroName: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 29,
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  heroSubtitle: {
    color: '#e2e8f0',
    fontSize: 13.5,
    fontWeight: '600',
  },
  contentWrap: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 14,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  primaryBadge: {
    backgroundColor: THEME.ink,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
  },
  primaryBadgeText: {
    color: THEME.gold,
    fontSize: 11.5,
    fontWeight: '800',
  },
  tagPill: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  tagPillText: {
    color: THEME.inkSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  infoCard: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radius,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 15,
    gap: 10,
    ...CARD_SHADOW,
  },
  cardHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: THEME.subtle,
    letterSpacing: 0.7,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  detailIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: THEME.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  detailTextWrap: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.subtle,
  },
  detailValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: THEME.ink,
    marginTop: 1,
    lineHeight: 19,
  },
  bioBody: {
    fontSize: 14,
    color: THEME.inkSecondary,
    lineHeight: 21,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  linkChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  eventsSection: {
    marginTop: 4,
    gap: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: THEME.ink,
    letterSpacing: 0.5,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.red,
  },
  eventsList: {
    gap: 12,
  },
  eventCard: {
    flexDirection: 'row',
    backgroundColor: THEME.surface,
    borderRadius: THEME.radius,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 10,
    gap: 12,
    ...CARD_SHADOW,
  },
  eventCardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  eventThumb: {
    width: 82,
    height: 92,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: THEME.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventThumbImage: {
    borderRadius: 10,
  },
  miniFeaturedBadge: {
    position: 'absolute',
    top: 5,
    left: 5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: THEME.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventInfo: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 4,
  },
  eventTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: THEME.ink,
    lineHeight: 19,
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  eventMeta: {
    fontSize: 12,
    color: THEME.muted,
    fontWeight: '500',
    flex: 1,
  },
  eventFoot: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eventPrice: {
    fontSize: 13.5,
    fontWeight: '900',
    color: THEME.green,
  },
  eventCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  eventCtaText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.red,
  },
  emptyEventsBox: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radius,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyEventsTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.ink,
  },
  emptyEventsSub: {
    fontSize: 13,
    color: THEME.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  browseBtn: {
    marginTop: 4,
    backgroundColor: THEME.ink,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  browseBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  notFoundWrap: {
    flex: 1,
    backgroundColor: THEME.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.ink,
    textAlign: 'center',
  },
  notFoundSub: {
    fontSize: 13.5,
    color: THEME.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  notFoundBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.red,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  notFoundBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
