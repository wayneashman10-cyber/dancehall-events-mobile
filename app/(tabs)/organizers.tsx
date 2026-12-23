import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  ListRenderItem,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { BrandHeader } from '@/components/BrandHeader';
import { CARD_SHADOW, THEME } from '@/constants/theme';
import { useEvents } from '@/context/EventsContext';
import { CountryCode, DancehallEvent, Organizer } from '@/types/events';

const COUNTRY_FILTERS: { label: string; value: CountryCode }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'US', value: 'US' },
  { label: 'Jamaica', value: 'JM' },
  { label: 'UK', value: 'UK' },
  { label: 'Canada', value: 'CA' },
];

export default function OrganizersScreen() {
  const router = useRouter();
  const { events, organizers, isRefreshing, refreshData } = useEvents();

  const [country, setCountry] = useState<CountryCode>('ALL');
  const [query, setQuery] = useState('');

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

  const eventsByOrganizer = useMemo(() => {
    const map = new Map<string, DancehallEvent[]>();
    for (const org of organizers) {
      const orgNameLower = org.name.trim().toLowerCase();
      const matching = events.filter((ev) => {
        if (org.wpId !== undefined && ev.organizerWpId !== undefined) {
          return ev.organizerWpId === org.wpId;
        }
        return ev.organizer.trim().toLowerCase().includes(orgNameLower);
      });
      map.set(org.id, matching);
    }
    return map;
  }, [organizers, events]);

  const handleOpenOrganizer = useCallback(
    (organizerId: string) => {
      router.push({
        pathname: '/organizer/[id]',
        params: { id: organizerId },
      });
    },
    [router]
  );

  const handleOpenEvent = useCallback(
    (eventId: string) => {
      router.push({
        pathname: '/event/[id]',
        params: { id: eventId },
      });
    },
    [router]
  );

  const keyExtractor = useCallback((item: Organizer) => item.id, []);

  const renderItem: ListRenderItem<Organizer> = useCallback(
    ({ item: org }) => {
      const matching = eventsByOrganizer.get(org.id) ?? [];
      const initials = org.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase();

      return (
        <View style={styles.cardWrap}>
          <Pressable
            onPress={() => handleOpenOrganizer(org.id)}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            accessibilityRole="button"
            accessibilityLabel={`View organizer profile for ${org.name}`}
          >
            <View style={styles.orgCardBody}>
              <View style={styles.orgTop}>
                <View style={styles.orgAvatar}>
                  <Text style={styles.orgInitials}>{initials || 'DE'}</Text>
                </View>
                <View style={styles.orgHeaderInfo}>
                  <View style={styles.orgNameRow}>
                    <Text style={styles.orgName} numberOfLines={2}>
                      {org.name}
                    </Text>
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
                      handleOpenEvent(matching[0].id);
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
        </View>
      );
    },
    [eventsByOrganizer, handleOpenOrganizer, handleOpenEvent]
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.headerBlock}>
        <Text style={styles.pageTitle}>Event Organizers</Text>
        <Text style={styles.pageSub}>
          Connect with verified Jamaican & diaspora dancehall promoters and event organizers.
        </Text>

        <View style={styles.searchRow}>
          <Ionicons name="search" size={16} color={THEME.subtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search organizers or regions..."
            placeholderTextColor={THEME.subtle}
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={THEME.subtle} />
            </Pressable>
          ) : null}
        </View>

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
    ),
    [query, country]
  );

  const listEmpty = useMemo(
    () => (
      <View style={styles.emptyWrap}>
        <View style={styles.emptyBox}>
          <Ionicons name="people-outline" size={30} color={THEME.subtle} />
          <Text style={styles.emptyTitle}>No organizers match that search</Text>
          <Text style={styles.emptySub}>Try another promoter name, region, or country filter.</Text>
        </View>
      </View>
    ),
    []
  );

  return (
    <View style={styles.screen}>
      <BrandHeader />

      <FlatList
        data={filteredOrganizers}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refreshData}
            tintColor={THEME.red}
            colors={[THEME.red, THEME.green]}
          />
        }
      />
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
    paddingBottom: 14,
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 12,
    marginTop: 2,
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
  cardWrap: {
    paddingHorizontal: 16,
    marginBottom: 14,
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
    flexShrink: 1,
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
  emptyWrap: {
    paddingHorizontal: 16,
  },
  emptyBox: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radius,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.ink,
  },
  emptySub: {
    fontSize: 13,
    color: THEME.muted,
    textAlign: 'center',
  },
});
