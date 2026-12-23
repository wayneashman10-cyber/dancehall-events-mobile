import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { BrandHeader } from '@/components/BrandHeader';
import { CARD_SHADOW, THEME } from '@/constants/theme';
import { useEvents } from '@/context/EventsContext';
import { CountryCode } from '@/types/events';

const COUNTRY_FILTERS: { label: string; value: CountryCode }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'US', value: 'US' },
  { label: 'Jamaica', value: 'JM' },
  { label: 'UK', value: 'UK' },
  { label: 'Canada', value: 'CA' },
];

export default function VenuesScreen() {
  const router = useRouter();
  const { events, venues, isRefreshing, refreshData } = useEvents();

  const [country, setCountry] = useState<CountryCode>('ALL');
  const [query, setQuery] = useState('');

  const filteredVenues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return venues.filter((v) => {
      if (country !== 'ALL' && v.country !== country) return false;
      if (
        q &&
        !v.name.toLowerCase().includes(q) &&
        !v.city.toLowerCase().includes(q) &&
        !v.address.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [venues, country, query]);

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
          <Text style={styles.pageTitle}>Dancehall Venues</Text>
          <Text style={styles.pageSub}>
            Discover open-air lawns, sound arenas, brunch courtyards, and festival grounds across 4
            countries.
          </Text>

          <View style={styles.searchRow}>
            <Ionicons name="search" size={16} color={THEME.subtle} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search venues, streets, or cities..."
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

        <View style={styles.listWrap}>
          {filteredVenues.map((venue) => {
            const venueEvents = events.filter(
              (ev) =>
                ev.venueId === venue.id ||
                (venue.wpId !== undefined && ev.venueWpId === venue.wpId) ||
                ev.venueName.toLowerCase() === venue.name.toLowerCase()
            );

            return (
              <Pressable
                key={venue.id}
                onPress={() =>
                  router.push({
                    pathname: '/venue/[id]',
                    params: { id: venue.id },
                  })
                }
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                accessibilityRole="button"
                accessibilityLabel={`View venue profile for ${venue.name}`}
              >
                <View style={styles.cardTop}>
                  <View style={styles.venueIcon}>
                    <Ionicons name="location" size={20} color={THEME.red} />
                  </View>
                  <View style={styles.venueHead}>
                    <Text style={styles.venueName}>{venue.name}</Text>
                    <Text style={styles.venueCity}>{venue.city}</Text>
                  </View>
                  <View style={styles.capBadge}>
                    <Text style={styles.capText}>{venue.capacity}</Text>
                  </View>
                </View>

                <Text style={styles.address}>{venue.address}</Text>
                <Text style={styles.desc}>{venue.description}</Text>

                <View style={styles.tagRow}>
                  {venue.vibeTags.map((tag) => (
                    <View key={tag} style={styles.tag}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>

                {venueEvents.length > 0 ? (
                  <View style={styles.upcomingBox}>
                    <Text style={styles.upcomingTitle}>NEXT UP HERE</Text>
                    {venueEvents.slice(0, 2).map((ev) => (
                      <Pressable
                        key={ev.id}
                        onPress={(e) => {
                          e.stopPropagation();
                          router.push({
                            pathname: '/event/[id]',
                            params: { id: ev.id },
                          });
                        }}
                        style={({ pressed }) => [
                          styles.upcomingRow,
                          pressed && { opacity: 0.85 },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.upcomingEventTitle} numberOfLines={1}>
                            {ev.title}
                          </Text>
                          <Text style={styles.upcomingEventMeta}>
                            {ev.dateLabel} • {ev.price}
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={THEME.red} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <View style={styles.cardFoot}>
                  <Text style={styles.upcomingCount}>
                    {venueEvents.length} upcoming event{venueEvents.length === 1 ? '' : 's'}
                  </Text>
                  <View style={styles.linkBtn}>
                    <Text style={styles.linkBtnText}>View Profile</Text>
                    <Ionicons name="arrow-forward" size={14} color={THEME.red} />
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
    backgroundColor: THEME.ink,
    borderColor: THEME.ink,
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
    padding: 15,
    gap: 10,
    ...CARD_SHADOW,
  },
  cardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.992 }],
  },
  cardFoot: {
    marginTop: 4,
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
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  venueIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: THEME.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  venueHead: {
    flex: 1,
  },
  venueName: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  venueCity: {
    fontSize: 12.5,
    fontWeight: '600',
    color: THEME.green,
    marginTop: 1,
  },
  capBadge: {
    backgroundColor: THEME.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  capText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.inkSecondary,
  },
  address: {
    fontSize: 12.5,
    color: THEME.subtle,
    fontWeight: '600',
  },
  desc: {
    fontSize: 13.5,
    color: THEME.muted,
    lineHeight: 19,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    backgroundColor: THEME.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: THEME.inkSecondary,
  },
  upcomingBox: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.surfaceMuted,
    gap: 8,
  },
  upcomingTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    color: THEME.subtle,
    letterSpacing: 0.5,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.bg,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  upcomingEventTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: THEME.ink,
  },
  upcomingEventMeta: {
    fontSize: 12,
    color: THEME.muted,
    marginTop: 2,
  },
});
