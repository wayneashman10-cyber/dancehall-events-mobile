import React, { useMemo, useRef, useState } from 'react';
import {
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
import { EventCard } from '@/components/EventCard';
import { OptionPickerModal } from '@/components/OptionPickerModal';
import { CARD_SHADOW, THEME } from '@/constants/theme';
import { useEvents } from '@/context/EventsContext';
import { COUNTRY_OPTIONS, LOCATION_PILLS, WHEN_OPTIONS } from '@/data/seedData';
import { CountryCode, WhenFilter } from '@/types/events';

type QuickChipId =
  | 'ALL'
  | 'today'
  | 'tomorrow'
  | 'weekend'
  | 'Sound Clash'
  | 'Stage Show'
  | 'SAVED';

const QUICK_CHIPS: { id: QuickChipId; label: string }[] = [
  { id: 'ALL', label: 'All Upcoming' },
  { id: 'today', label: 'Tonight' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'weekend', label: 'This Weekend' },
  { id: 'Sound Clash', label: 'Sound Clashes' },
  { id: 'Stage Show', label: 'Stage Shows' },
  { id: 'SAVED', label: 'Saved' },
];

export default function EventsScreen() {
  const router = useRouter();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const {
    events,
    savedIds,
    isSaved,
    toggleSave,
    regionSearch,
    setRegionSearch,
    isRefreshing,
    refreshData,
    syncError,
  } = useEvents();

  const [country, setCountry] = useState<CountryCode>('ALL');
  const [when, setWhen] = useState<WhenFilter>('ALL');
  const [activeCat, setActiveCat] = useState<string>('');
  const [onlySaved, setOnlySaved] = useState<boolean>(false);
  const [activeChip, setActiveChip] = useState<QuickChipId>('ALL');

  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [whenModalOpen, setWhenModalOpen] = useState(false);

  const selectedCountryLabel =
    COUNTRY_OPTIONS.find((c) => c.value === country)?.label ?? 'All Countries';
  const selectedWhenLabel =
    WHEN_OPTIONS.find((w) => w.value === when)?.label ?? 'All Upcoming Dates';

  const filteredEvents = useMemo(() => {
    const q = regionSearch.trim().toLowerCase();
    return events.filter((ev) => {
      if (onlySaved && !savedIds.includes(ev.id)) return false;
      if (country !== 'ALL' && ev.country !== country) return false;
      if (
        q &&
        !ev.location.toLowerCase().includes(q) &&
        !ev.title.toLowerCase().includes(q) &&
        !ev.sound.toLowerCase().includes(q) &&
        !ev.venueName.toLowerCase().includes(q) &&
        !(ev.locationTaxonomies?.some((loc) => loc.toLowerCase().includes(q)) ?? false)
      ) {
        return false;
      }
      if (when !== 'ALL' && ev.when !== when) return false;
      if (activeCat && ev.category !== activeCat) return false;
      return true;
    });
  }, [events, savedIds, onlySaved, country, regionSearch, when, activeCat]);

  const handleChipPress = (chipId: QuickChipId) => {
    setActiveChip(chipId);
    if (chipId === 'SAVED') {
      setOnlySaved(true);
      setActiveCat('');
      setWhen('ALL');
    } else if (chipId === 'ALL' || chipId === 'today' || chipId === 'tomorrow' || chipId === 'weekend') {
      setOnlySaved(false);
      setActiveCat('');
      setWhen(chipId);
    } else {
      setOnlySaved(false);
      setWhen('ALL');
      setActiveCat(chipId);
    }
  };

  const handleResetFilters = () => {
    setCountry('ALL');
    setRegionSearch('');
    setWhen('ALL');
    setActiveCat('');
    setOnlySaved(false);
    setActiveChip('ALL');
  };

  const handleLocationPill = (query: string) => {
    setCountry('ALL');
    setOnlySaved(false);
    setRegionSearch(query);
    scrollRef.current?.scrollTo({ y: 260, animated: true });
  };

  const hasActiveFilters =
    country !== 'ALL' || regionSearch.trim().length > 0 || when !== 'ALL' || activeCat !== '' || onlySaved;

  return (
    <View style={styles.screen}>
      <BrandHeader />

      <ScrollView
        ref={scrollRef}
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
        {syncError ? (
          <View style={styles.offlineBanner}>
            <Ionicons name="cloud-offline-outline" size={15} color={THEME.inkSecondary} />
            <Text style={styles.offlineBannerText}>
              Showing cached listings — pull down to retry live sync.
            </Text>
          </View>
        ) : null}

        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.eyebrow}>
            <Text style={styles.eyebrowText}>US • JAMAICA • UK • CANADA</Text>
          </View>
          <Text style={styles.heroTitle}>Discover Jamaican Dancehall Events Worldwide</Text>
          <Text style={styles.heroSubtitle}>
            Find upcoming dances, sound clashes, parties, and stage shows from your local town to
            New York City, statewide, or islandwide in Jamaica.
          </Text>

          {/* Cascading Search Card */}
          <View style={styles.searchCard}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>COUNTRY</Text>
              <Pressable
                onPress={() => setCountryModalOpen(true)}
                style={styles.selectBox}
                accessibilityRole="button"
              >
                <Text style={styles.selectValue} numberOfLines={1}>
                  {selectedCountryLabel}
                </Text>
                <Ionicons name="chevron-down" size={18} color={THEME.muted} />
              </Pressable>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>STATE / PARISH / COUNTY / CITY</Text>
              <View style={styles.inputRow}>
                <Ionicons name="search" size={16} color={THEME.subtle} />
                <TextInput
                  value={regionSearch}
                  onChangeText={setRegionSearch}
                  placeholder="e.g., Brooklyn, Kingston, Queens, St. Andrew"
                  placeholderTextColor={THEME.subtle}
                  style={styles.textInput}
                  returnKeyType="search"
                />
                {regionSearch.length > 0 ? (
                  <Pressable onPress={() => setRegionSearch('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={THEME.subtle} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>WHEN</Text>
              <Pressable
                onPress={() => setWhenModalOpen(true)}
                style={styles.selectBox}
                accessibilityRole="button"
              >
                <Text style={styles.selectValue} numberOfLines={1}>
                  {selectedWhenLabel}
                </Text>
                <Ionicons name="chevron-down" size={18} color={THEME.muted} />
              </Pressable>
            </View>

            <View style={styles.searchActionRow}>
              <Pressable
                onPress={() => scrollRef.current?.scrollTo({ y: 420, animated: true })}
                style={({ pressed }) => [styles.findBtn, pressed && { opacity: 0.9 }]}
              >
                <Ionicons name="search" size={16} color="#ffffff" />
                <Text style={styles.findBtnText}>Find Events</Text>
              </Pressable>
              {hasActiveFilters ? (
                <Pressable onPress={handleResetFilters} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>Reset</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Horizontal Quick Timing & Category Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipStrip}
          >
            {QUICK_CHIPS.map((chip) => {
              const active = activeChip === chip.id;
              const badgeCount = chip.id === 'SAVED' && savedIds.length > 0 ? ` (${savedIds.length})` : '';
              return (
                <Pressable
                  key={chip.id}
                  onPress={() => handleChipPress(chip.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {chip.label}
                    {badgeCount}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Events Section */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>
              {onlySaved ? 'SAVED EVENTS' : 'FEATURED EVENTS'}
            </Text>
            <Text style={styles.sectionCount}>
              Showing {filteredEvents.length} Event{filteredEvents.length === 1 ? '' : 's'}
            </Text>
          </View>

          {filteredEvents.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="musical-notes-outline" size={32} color={THEME.subtle} />
              <Text style={styles.emptyTitle}>No events match that filter yet</Text>
              <Text style={styles.emptySubtitle}>
                {onlySaved
                  ? 'Tap the heart on any event flyer to save dances you want to attend.'
                  : 'Try clearing the city/parish search or switching back to All Upcoming Dates.'}
              </Text>
              <Pressable onPress={handleResetFilters} style={styles.emptyBtn}>
                <Text style={styles.emptyBtnText}>Show All Events</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.cardsStack}>
              {filteredEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  saved={isSaved(ev.id)}
                  onToggleSave={() => toggleSave(ev.id)}
                  onPress={() =>
                    router.push({
                      pathname: '/event/[id]',
                      params: { id: ev.id },
                    })
                  }
                />
              ))}
            </View>
          )}
        </View>

        {/* Browse by Location Pills */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>BROWSE BY LOCATION</Text>
            <Text style={styles.sectionCount}>Tap to filter</Text>
          </View>

          <View style={styles.locWrap}>
            {LOCATION_PILLS.map((pill) => {
              const active =
                pill.query !== '' &&
                regionSearch.trim().toLowerCase() === pill.query.toLowerCase();
              return (
                <Pressable
                  key={pill.label}
                  onPress={() => handleLocationPill(pill.query)}
                  style={[styles.locPill, active && styles.locPillActive]}
                >
                  <Text style={[styles.locPillText, active && styles.locPillTextActive]}>
                    {pill.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Promoter Callout Banner */}
        <Pressable
          onPress={() => router.navigate('/promote')}
          style={({ pressed }) => [styles.promoBanner, pressed && { opacity: 0.94 }]}
        >
          <View style={styles.promoBadge}>
            <Text style={styles.promoBadgeText}>PROMOTERS • SOUNDS • VENUES</Text>
          </View>
          <Text style={styles.promoTitle}>Promote Your Next Dance or Sound Clash</Text>
          <Text style={styles.promoDesc}>
            Use Gemini AI Auto-Fill to turn your flyer caption into a live Featured listing in
            seconds. Plans start at $30/mo.
          </Text>
          <View style={styles.promoCta}>
            <Text style={styles.promoCtaText}>Submit Event & View Plans</Text>
            <Ionicons name="arrow-forward" size={15} color="#ffffff" />
          </View>
        </Pressable>
      </ScrollView>

      <OptionPickerModal
        visible={countryModalOpen}
        title="Select Country"
        options={COUNTRY_OPTIONS}
        selectedValue={country}
        onSelect={setCountry}
        onClose={() => setCountryModalOpen(false)}
      />

      <OptionPickerModal
        visible={whenModalOpen}
        title="When Are You Going?"
        options={WHEN_OPTIONS}
        selectedValue={when}
        onSelect={(val) => {
          setWhen(val);
          setOnlySaved(false);
          setActiveCat('');
          setActiveChip(val);
        }}
        onClose={() => setWhenModalOpen(false)}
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
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: THEME.goldSoft,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  offlineBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkSecondary,
    flexShrink: 1,
  },
  hero: {
    paddingHorizontal: 16,
    paddingTop: 18,
    alignItems: 'center',
  },
  eyebrow: {
    backgroundColor: THEME.greenSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: THEME.radiusPill,
    marginBottom: 10,
  },
  eyebrowText: {
    color: THEME.green,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: THEME.ink,
    textAlign: 'center',
    lineHeight: 30,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: THEME.muted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
    paddingHorizontal: 6,
  },
  searchCard: {
    width: '100%',
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 13,
    gap: 11,
    ...CARD_SHADOW,
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.muted,
    letterSpacing: 0.4,
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: THEME.surface,
  },
  selectValue: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.ink,
    flex: 1,
    marginRight: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: THEME.surface,
  },
  textInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '600',
    color: THEME.ink,
  },
  searchActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  findBtn: {
    flex: 1,
    backgroundColor: THEME.ink,
    borderRadius: 10,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  findBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  clearBtn: {
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.surfaceMuted,
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
  },
  chipStrip: {
    paddingTop: 14,
    paddingBottom: 4,
    gap: 8,
    alignSelf: 'flex-start',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radiusPill,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
  },
  chipActive: {
    backgroundColor: THEME.ink,
    borderColor: THEME.ink,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  chipTextActive: {
    color: '#ffffff',
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 18,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: THEME.ink,
    letterSpacing: 0.5,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.red,
  },
  cardsStack: {
    gap: 14,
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
  emptySubtitle: {
    fontSize: 13,
    color: THEME.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: 6,
    backgroundColor: THEME.ink,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  locWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  locPill: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: THEME.radiusPill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  locPillActive: {
    borderColor: THEME.red,
    backgroundColor: THEME.redSoft,
  },
  locPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
  },
  locPillTextActive: {
    color: THEME.red,
  },
  promoBanner: {
    marginHorizontal: 16,
    marginTop: 24,
    backgroundColor: THEME.ink,
    borderRadius: THEME.radiusLg,
    padding: 18,
    gap: 8,
    ...CARD_SHADOW,
  },
  promoBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  promoBadgeText: {
    color: THEME.gold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  promoTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 23,
  },
  promoDesc: {
    color: '#cbd5e1',
    fontSize: 13,
    lineHeight: 19,
  },
  promoCta: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: THEME.red,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  promoCtaText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
