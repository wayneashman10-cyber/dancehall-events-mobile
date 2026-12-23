import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { BrandHeader } from '@/components/BrandHeader';
import { CARD_SHADOW, FLYER_GRADIENTS, THEME } from '@/constants/theme';
import { useEvents } from '@/context/EventsContext';
import { CountryCode } from '@/types/events';

const COUNTRY_FILTERS: { label: string; value: CountryCode }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'US', value: 'US' },
  { label: 'Jamaica', value: 'JM' },
  { label: 'UK', value: 'UK' },
  { label: 'Canada', value: 'CA' },
];

export default function SoundsScreen() {
  const router = useRouter();
  const {
    events,
    soundSystems,
    organizers,
    setRegionSearch,
    isRefreshing,
    refreshData,
  } = useEvents();

  const [tab, setTab] = useState<'sounds' | 'organizers'>('sounds');
  const [country, setCountry] = useState<CountryCode>('ALL');
  const [query, setQuery] = useState('');

  const filteredSounds = useMemo(() => {
    const q = query.trim().toLowerCase();
    return soundSystems.filter((s) => {
      if (country !== 'ALL' && s.country !== country) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.origin.toLowerCase().includes(q) &&
        !s.specialty.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [soundSystems, country, query]);

  const filteredOrganizers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return organizers.filter((o) => {
      if (country !== 'ALL' && o.country !== country) return false;
      if (
        q &&
        !o.name.toLowerCase().includes(q) &&
        !o.region.toLowerCase().includes(q) &&
        !o.focus.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [organizers, country, query]);

  const openEventsForTerm = (term: string) => {
    const primaryToken = term.split('/')[0].trim();
    setRegionSearch(primaryToken);
    router.navigate('/');
  };

  return (
    <View style={styles.screen}>
      <BrandHeader />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refreshData}
            tintColor={THEME.red}
            colors={[THEME.red, THEME.green]}
          />
        }
      >
        <View style={styles.headerBlock}>
          <Text style={styles.pageTitle}>Sound Systems & Organizers</Text>
          <Text style={styles.pageSub}>
            Explore verified Jamaican & diaspora sound systems, selectors, and event promoters.
          </Text>

          {/* Segmented Toggle */}
          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => setTab('sounds')}
              style={[styles.segmentBtn, tab === 'sounds' && styles.segmentBtnActive]}
            >
              <Ionicons
                name="volume-high"
                size={15}
                color={tab === 'sounds' ? '#ffffff' : THEME.muted}
              />
              <Text style={[styles.segmentText, tab === 'sounds' && styles.segmentTextActive]}>
                Sound Systems ({soundSystems.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setTab('organizers')}
              style={[styles.segmentBtn, tab === 'organizers' && styles.segmentBtnActive]}
            >
              <Ionicons
                name="ticket"
                size={15}
                color={tab === 'organizers' ? '#ffffff' : THEME.muted}
              />
              <Text style={[styles.segmentText, tab === 'organizers' && styles.segmentTextActive]}>
                Organizers ({organizers.length})
              </Text>
            </Pressable>
          </View>

          {/* Search Bar */}
          <View style={styles.searchRow}>
            <Ionicons name="search" size={16} color={THEME.subtle} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={
                tab === 'sounds' ? 'Search sound systems or cities...' : 'Search organizers or regions...'
              }
              placeholderTextColor={THEME.subtle}
              style={styles.searchInput}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={THEME.subtle} />
              </Pressable>
            ) : null}
          </View>

          {/* Country Pills */}
          <ScrollView
            horizontal
            nestedScrollEnabled={true}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsRow}
          >
            {COUNTRY_FILTERS.map((c) => {
              const active = country === c.value;
              return (
                <Pressable
                  key={c.value}
                  onPress={() => setCountry(c.value)}
                  style={[styles.pill, active && styles.pillActive]}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>{c.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.listWrap}>
          {tab === 'sounds'
            ? filteredSounds.map((sound) => {
                const matching = events.filter((ev) => {
                  if (sound.wpId !== undefined && ev.soundWpIds?.includes(sound.wpId)) {
                    return true;
                  }
                  return ev.sound
                    .toLowerCase()
                    .includes(sound.name.split('/')[0].trim().toLowerCase());
                });
                const colors = FLYER_GRADIENTS[sound.accentStyle] ?? FLYER_GRADIENTS.default;

                return (
                  <Pressable
                    key={sound.id}
                    onPress={() =>
                      router.push({
                        pathname: '/sound/[id]',
                        params: { id: sound.id },
                      })
                    }
                    style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`View sound system profile for ${sound.name}`}
                  >
                    <LinearGradient
                      colors={colors}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.soundBanner}
                    >
                      <View style={styles.bannerTop}>
                        <View style={styles.countryBadge}>
                          <Text style={styles.countryBadgeText}>{sound.country}</Text>
                        </View>
                        {sound.verified ? (
                          <View style={styles.verifiedBadge}>
                            <Ionicons name="checkmark-circle" size={13} color={THEME.green} />
                            <Text style={styles.verifiedText}>Verified Sound</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.soundName}>{sound.name}</Text>
                      <Text style={styles.soundOrigin}>{sound.origin}</Text>
                    </LinearGradient>

                    <View style={styles.cardBody}>
                      <Text style={styles.bioText}>{sound.bio}</Text>

                      <View style={styles.detailLine}>
                        <Text style={styles.detailKey}>Selectors: </Text>
                        <Text style={styles.detailVal}>{sound.selectors}</Text>
                      </View>
                      <View style={styles.detailLine}>
                        <Text style={styles.detailKey}>Specialty: </Text>
                        <Text style={styles.detailVal}>{sound.specialty}</Text>
                      </View>

                      <View style={styles.cardFoot}>
                        <Text style={styles.upcomingCount}>
                          {matching.length} upcoming event{matching.length === 1 ? '' : 's'}
                        </Text>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            openEventsForTerm(sound.name);
                          }}
                          hitSlop={8}
                          style={styles.linkBtn}
                        >
                          <Text style={styles.linkBtnText}>See Events</Text>
                          <Ionicons name="arrow-forward" size={14} color={THEME.red} />
                        </Pressable>
                      </View>
                    </View>
                  </Pressable>
                );
              })
            : filteredOrganizers.map((org) => {
                const matching = events.filter((ev) => {
                  if (org.wpId !== undefined && ev.organizerWpId !== undefined) {
                    return ev.organizerWpId === org.wpId;
                  }
                  return ev.organizer.toLowerCase().includes(org.name.toLowerCase());
                });
                return (
                  <Pressable
                    key={org.id}
                    onPress={() =>
                      router.push({
                        pathname: '/organizer/[id]',
                        params: { id: org.id },
                      })
                    }
                    style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`View organizer profile for ${org.name}`}
                  >
                    <View style={styles.orgCardBody}>
                      <View style={styles.orgTop}>
                        <View style={styles.orgAvatar}>
                          <Text style={styles.orgInitials}>
                            {org.name
                              .split(' ')
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((w) => w[0])
                              .join('')
                              .toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.orgHeaderInfo}>
                          <View style={styles.orgNameRow}>
                            <Text style={styles.orgName}>{org.name}</Text>
                            {org.verified ? (
                              <Ionicons name="checkmark-circle" size={16} color={THEME.green} />
                            ) : null}
                          </View>
                          <Text style={styles.orgRegion}>{org.region}</Text>
                        </View>
                      </View>

                      <View style={styles.focusBadge}>
                        <Text style={styles.focusBadgeText}>{org.focus}</Text>
                      </View>

                      <Text style={styles.bioText}>{org.bio}</Text>

                      <View style={styles.cardFoot}>
                        <Text style={styles.upcomingCount}>
                          {matching.length} active listing{matching.length === 1 ? '' : 's'}
                        </Text>
                        {matching[0] ? (
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              router.push({
                                pathname: '/event/[id]',
                                params: { id: matching[0].id },
                              });
                            }}
                            hitSlop={8}
                            style={styles.linkBtn}
                          >
                            <Text style={styles.linkBtnText}>Latest Event</Text>
                            <Ionicons name="arrow-forward" size={14} color={THEME.red} />
                          </Pressable>
                        ) : (
                          <View style={styles.linkBtn}>
                            <Text style={styles.linkBtnText}>View Profile</Text>
                            <Ionicons name="arrow-forward" size={14} color={THEME.red} />
                          </View>
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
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
  headerBlock: {
    paddingHorizontal: 16,
    paddingTop: 18,
    gap: 10,
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: THEME.ink,
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 13.5,
    color: THEME.muted,
    lineHeight: 19,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceMuted,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    marginTop: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  segmentBtnActive: {
    backgroundColor: THEME.ink,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: THEME.muted,
  },
  segmentTextActive: {
    color: '#ffffff',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: THEME.ink,
  },
  pillsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: THEME.radiusPill,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  pillActive: {
    backgroundColor: THEME.red,
    borderColor: THEME.red,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  pillTextActive: {
    color: '#ffffff',
  },
  listWrap: {
    paddingHorizontal: 16,
    marginTop: 14,
    gap: 14,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radius,
    borderWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },
  cardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.992 }],
  },
  soundBanner: {
    padding: 14,
    gap: 4,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  countryBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  countryBadgeText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '800',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.greenSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedText: {
    color: THEME.green,
    fontSize: 10.5,
    fontWeight: '800',
  },
  soundName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  soundOrigin: {
    color: '#e2e8f0',
    fontSize: 12.5,
    fontWeight: '600',
  },
  cardBody: {
    padding: 14,
    gap: 6,
  },
  orgCardBody: {
    padding: 15,
    gap: 10,
  },
  orgTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  orgAvatar: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: THEME.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orgInitials: {
    color: THEME.gold,
    fontSize: 16,
    fontWeight: '900',
  },
  orgHeaderInfo: {
    flex: 1,
  },
  orgNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orgName: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  orgRegion: {
    fontSize: 12.5,
    color: THEME.muted,
    marginTop: 2,
  },
  focusBadge: {
    alignSelf: 'flex-start',
    backgroundColor: THEME.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
  },
  focusBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: THEME.inkSecondary,
  },
  bioText: {
    fontSize: 13,
    color: THEME.muted,
    lineHeight: 19,
  },
  detailLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  detailKey: {
    fontSize: 12.5,
    fontWeight: '800',
    color: THEME.ink,
  },
  detailVal: {
    fontSize: 12.5,
    color: THEME.inkSecondary,
    flexShrink: 1,
  },
  cardFoot: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  upcomingCount: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.green,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: THEME.red,
  },
});
