import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { BrandHeader } from '@/components/BrandHeader';
import { CARD_SHADOW, FLYER_GRADIENTS, THEME } from '@/constants/theme';
import { useEvents } from '@/context/EventsContext';
import { PROMOTER_PLANS, SAMPLE_FLYER_CAPTIONS } from '@/data/seedData';
import {
  EventCategory,
  EventCountry,
  EventWhen,
  FlyerStyle,
  PromoterPlan,
} from '@/types/events';
import { inferWhenFromDateLabel, parseFlyerCaption } from '@/utils/flyerAutoFill';

const COUNTRIES: EventCountry[] = ['US', 'JM', 'UK', 'CA'];
const CATEGORIES: EventCategory[] = [
  'Sound Clash',
  'Sound System Session',
  'Day Party',
  'Stage Show',
  'Street Dance',
];
const WHEN_CHOICES: { label: string; value: EventWhen }[] = [
  { label: 'Tonight', value: 'today' },
  { label: 'Tomorrow', value: 'tomorrow' },
  { label: 'This Weekend', value: 'weekend' },
];
const FLYER_THEMES: { label: string; value: FlyerStyle }[] = [
  { label: 'Classic', value: 'default' },
  { label: 'Kingston', value: 'alt-2' },
  { label: 'Day Fete', value: 'alt-3' },
  { label: 'Brixton', value: 'alt-4' },
];
const PAYMENT_METHODS = ['Credit / Debit Card', 'Zelle', 'Western Union', 'Cash'] as const;

export default function PromoteScreen() {
  const router = useRouter();
  const { addEvent, selectedPlanId, selectPlan } = useEvents();

  const [mode, setMode] = useState<'submit' | 'plans'>('submit');

  // AI Auto-Fill state
  const [flyerCaption, setFlyerCaption] = useState('');
  const [autoFillNotice, setAutoFillNotice] = useState('');
  const [isAutoFilling, setIsAutoFilling] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [flyerHeadline, setFlyerHeadline] = useState('');
  const [flyerImage, setFlyerImage] = useState<string | null>(null);
  const [country, setCountry] = useState<EventCountry>('US');
  const [location, setLocation] = useState('');
  const [venueName, setVenueName] = useState('');
  const [dateLabel, setDateLabel] = useState('');
  const [doorsTime, setDoorsTime] = useState('');
  const [when, setWhen] = useState<EventWhen>('weekend');
  const [category, setCategory] = useState<EventCategory>('Sound Clash');
  const [price, setPrice] = useState('');
  const [ticketDetails, setTicketDetails] = useState('');
  const [sound, setSound] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [ageLimit, setAgeLimit] = useState('');
  const [dressCode, setDressCode] = useState('');
  const [description, setDescription] = useState('');
  const [styleClass, setStyleClass] = useState<FlyerStyle>('default');

  // Plan checkout modal state
  const [checkoutPlan, setCheckoutPlan] = useState<PromoterPlan | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]>(
    'Credit / Debit Card'
  );

  const handleWhenSelect = (nextWhen: EventWhen) => {
    setWhen(nextWhen);
    const nextPrefix =
      nextWhen === 'today' ? 'Tonight' : nextWhen === 'tomorrow' ? 'Tomorrow' : 'This Weekend';
    const trimmedDate = dateLabel.trim();
    const trimmedDoors = doorsTime.trim();
    if (!trimmedDate) {
      setDateLabel(trimmedDoors ? `${nextPrefix} • ${trimmedDoors}` : '');
    } else if (/^(Tonight|Tomorrow|This Saturday|This Sunday|This Weekend)\b/i.test(trimmedDate)) {
      setDateLabel(
        trimmedDate.replace(/^(Tonight|Tomorrow|This Saturday|This Sunday|This Weekend)\b/i, nextPrefix)
      );
    }
  };

  const handleDateLabelChange = (value: string) => {
    setDateLabel(value);
    const inferred = inferWhenFromDateLabel(value);
    if (inferred) {
      setWhen(inferred);
    }
  };

  const handlePickFlyerImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Photo Library Access Needed',
          'Please allow photo library access in your device settings to upload an event flyer.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 5],
        quality: 0.85,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setFlyerImage(result.assets[0].uri);
      }
    } catch {
      Alert.alert(
        'Could Not Open Gallery',
        'Something went wrong while opening your photo library. Please try again.'
      );
    }
  };

  const handleAutoFill = async (sourceText?: string) => {
    const raw = (sourceText ?? flyerCaption).trim();
    if (!raw) {
      Alert.alert(
        'Paste a Flyer Caption First',
        'Paste your Instagram caption or tap one of the sample flyers below to try Gemini AI Auto-Fill.'
      );
      return;
    }

    if (isAutoFilling) return;
    setIsAutoFilling(true);
    setAutoFillNotice('');

    try {
      const parsed = await parseFlyerCaption(raw);
      setTitle(parsed.title);
      setFlyerHeadline(parsed.flyerHeadline);
      setCountry(parsed.country);
      setLocation(parsed.location);
      setVenueName(parsed.venueName);
      setWhen(parsed.when);
      setDateLabel(parsed.dateLabel);
      setDoorsTime(parsed.doorsTime);
      setCategory(parsed.category);
      setPrice(parsed.price);
      setTicketDetails(parsed.ticketDetails);
      setSound(parsed.sound);
      setOrganizer(parsed.organizer);
      setAgeLimit(parsed.ageLimit);
      setDressCode(parsed.dressCode);
      setDescription(parsed.description);
      setAutoFillNotice(
        parsed.source === 'server'
          ? 'Auto-filled via DancehallEvents Gemini AI. Review and publish below!'
          : 'Auto-filled from your flyer caption (offline fallback). Review and publish below!'
      );
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handlePublish = () => {
    if (!title.trim() || !location.trim()) {
      Alert.alert('Missing Required Details', 'Please enter at least an Event Title and City/Location.');
      return;
    }

    const trimmedDate = dateLabel.trim();
    const trimmedDoors = doorsTime.trim();
    const resolvedDateLabel = trimmedDate
      ? trimmedDoors && !trimmedDate.toLowerCase().includes(trimmedDoors.toLowerCase()) && !/\d{1,2}(?::\d{2})?\s*(?:AM|PM)/i.test(trimmedDate)
        ? `${trimmedDate} • ${trimmedDoors}`
        : trimmedDate
      : `${when === 'today' ? 'Tonight' : when === 'tomorrow' ? 'Tomorrow' : 'This Saturday'} • ${trimmedDoors || '10:00 PM'}`;

    const created = addEvent({
      title: title.trim(),
      flyerHeadline: (flyerHeadline.trim() || title.trim()).toUpperCase().slice(0, 28),
      flyerImage: flyerImage ?? undefined,
      country,
      location: location.trim(),
      venueName: venueName.trim() || 'Featured Dancehall Venue',
      dateLabel: resolvedDateLabel,
      when,
      category,
      price: price.trim() || ticketDetails.trim() || '$30 Door',
      sound: sound.trim() || 'Guest Selectors',
      organizer: organizer.trim() || 'Verified Promoter',
      ageLimit: ageLimit.trim() || undefined,
      dressCode: dressCode.trim() || undefined,
      description:
        description.trim() ||
        'Featured Jamaican dancehall event submitted via DancehallEvents.com mobile app.',
      featured: true,
      styleClass,
    });

    // Clear form
    setFlyerCaption('');
    setAutoFillNotice('');
    setTitle('');
    setFlyerHeadline('');
    setFlyerImage(null);
    setLocation('');
    setVenueName('');
    setDateLabel('');
    setDoorsTime('');
    setPrice('');
    setTicketDetails('');
    setSound('');
    setOrganizer('');
    setAgeLimit('');
    setDressCode('');
    setDescription('');

    router.push({
      pathname: '/event/[id]',
      params: { id: created.id },
    });
  };

  const handleConfirmPlan = () => {
    if (!checkoutPlan) return;
    selectPlan(checkoutPlan.id);
    const chosenName = checkoutPlan.name;
    const chosenPay = paymentMethod;
    setCheckoutPlan(null);
    Alert.alert(
      'Plan Selected',
      `${chosenName} activated with ${chosenPay}. You can now submit Featured events across your regions.`
    );
  };

  const previewColors = FLYER_GRADIENTS[styleClass] ?? FLYER_GRADIENTS.default;

  return (
    <View style={styles.screen}>
      <BrandHeader showSubmitButton={false} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerBlock}>
          <Text style={styles.pageTitle}>Promote Your Event, Sound or Venue</Text>
          <Text style={styles.pageSub}>
            Create your listing with Gemini AI Auto-Fill, link your sound or venue, and scale from
            local town to multi-region.
          </Text>

          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => setMode('submit')}
              style={[styles.segmentBtn, mode === 'submit' && styles.segmentBtnActive]}
            >
              <Ionicons
                name="sparkles"
                size={15}
                color={mode === 'submit' ? '#ffffff' : THEME.muted}
              />
              <Text style={[styles.segmentText, mode === 'submit' && styles.segmentTextActive]}>
                Submit Event
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setMode('plans')}
              style={[styles.segmentBtn, mode === 'plans' && styles.segmentBtnActive]}
            >
              <Ionicons
                name="ribbon"
                size={15}
                color={mode === 'plans' ? '#ffffff' : THEME.muted}
              />
              <Text style={[styles.segmentText, mode === 'plans' && styles.segmentTextActive]}>
                Monthly Plans
              </Text>
            </Pressable>
          </View>
        </View>

        {mode === 'submit' ? (
          <View style={styles.sectionWrap}>
            {/* AI Auto-Fill Card */}
            <View style={styles.aiCard}>
              <View style={styles.aiHeader}>
                <View style={styles.aiBadge}>
                  <Ionicons name="sparkles" size={13} color={THEME.green} />
                  <Text style={styles.aiBadgeText}>GEMINI AI AUTO-FILL</Text>
                </View>
                <Text style={styles.aiHint}>Paste caption or tap a sample</Text>
              </View>

              <TextInput
                value={flyerCaption}
                onChangeText={setFlyerCaption}
                multiline
                numberOfLines={3}
                placeholder="Paste your Instagram / WhatsApp flyer text (e.g., title, date, city, sound system, entry price)..."
                placeholderTextColor={THEME.subtle}
                style={styles.aiInput}
                textAlignVertical="top"
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sampleRow}
              >
                {SAMPLE_FLYER_CAPTIONS.map((sample) => (
                  <Pressable
                    key={sample.label}
                    onPress={() => {
                      setFlyerCaption(sample.text);
                      handleAutoFill(sample.text);
                    }}
                    style={styles.sampleChip}
                  >
                    <Text style={styles.sampleChipText}>Try: {sample.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Pressable
                onPress={() => handleAutoFill()}
                disabled={isAutoFilling}
                style={({ pressed }) => [
                  styles.aiBtn,
                  isAutoFilling && { opacity: 0.75 },
                  pressed && { opacity: 0.9 },
                ]}
              >
                {isAutoFilling ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Ionicons name="sparkles" size={16} color="#ffffff" />
                )}
                <Text style={styles.aiBtnText}>
                  {isAutoFilling ? 'Extracting with Gemini...' : 'Auto-Fill Form from Caption'}
                </Text>
              </Pressable>

              {autoFillNotice ? (
                <View style={styles.noticeRow}>
                  <Ionicons name="checkmark-circle" size={16} color={THEME.green} />
                  <Text style={styles.noticeText}>{autoFillNotice}</Text>
                </View>
              ) : null}
            </View>

            {/* Live Flyer Preview & Gallery Upload */}
            <View style={styles.previewWrap}>
              <View style={styles.previewLabelRow}>
                <Text style={styles.blockLabel}>LIVE FLYER PREVIEW</Text>
                <Text style={styles.previewHint}>
                  {flyerImage ? 'Custom gallery flyer' : 'Gradient theme fallback'}
                </Text>
              </View>

              {flyerImage ? (
                <ImageBackground
                  source={{ uri: flyerImage }}
                  resizeMode="cover"
                  style={styles.previewFlyerImageWrap}
                  imageStyle={styles.previewFlyerImage}
                >
                  <LinearGradient
                    colors={['rgba(15, 23, 42, 0.35)', 'rgba(15, 23, 42, 0.12)', 'rgba(15, 23, 42, 0.78)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={styles.previewFlyer}
                  >
                    <View style={styles.previewTop}>
                      <View style={styles.previewCat}>
                        <Text style={styles.previewCatText}>{category}</Text>
                      </View>
                      <View style={styles.previewFeatured}>
                        <Text style={styles.previewFeaturedText}>FEATURED</Text>
                      </View>
                    </View>
                    <Text style={styles.previewHeadline} numberOfLines={2}>
                      {(flyerHeadline || title || 'YOUR FLYER HEADLINE').toUpperCase()}
                    </Text>
                  </LinearGradient>
                </ImageBackground>
              ) : (
                <LinearGradient
                  colors={previewColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.previewFlyer}
                >
                  <View style={styles.previewTop}>
                    <View style={styles.previewCat}>
                      <Text style={styles.previewCatText}>{category}</Text>
                    </View>
                    <View style={styles.previewFeatured}>
                      <Text style={styles.previewFeaturedText}>FEATURED</Text>
                    </View>
                  </View>
                  <Text style={styles.previewHeadline} numberOfLines={2}>
                    {(flyerHeadline || title || 'YOUR FLYER HEADLINE').toUpperCase()}
                  </Text>
                </LinearGradient>
              )}

              <View style={styles.uploadRow}>
                <Pressable
                  onPress={handlePickFlyerImage}
                  style={({ pressed }) => [styles.uploadBtn, pressed && { opacity: 0.9 }]}
                >
                  <Ionicons name="images-outline" size={16} color="#ffffff" />
                  <Text style={styles.uploadBtnText}>
                    {flyerImage ? 'Change Flyer Photo' : 'Upload Flyer from Gallery'}
                  </Text>
                </Pressable>

                {flyerImage ? (
                  <Pressable
                    onPress={() => setFlyerImage(null)}
                    style={({ pressed }) => [styles.removeFlyerBtn, pressed && { opacity: 0.85 }]}
                  >
                    <Ionicons name="trash-outline" size={15} color={THEME.red} />
                    <Text style={styles.removeFlyerText}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.themeRow}>
                {FLYER_THEMES.map((t) => (
                  <Pressable
                    key={t.value}
                    onPress={() => setStyleClass(t.value)}
                    style={[styles.themePill, styleClass === t.value && styles.themePillActive]}
                  >
                    <Text
                      style={[
                        styles.themePillText,
                        styleClass === t.value && styles.themePillTextActive,
                      ]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Form Fields */}
            <View style={styles.formCard}>
              <Field label="EVENT TITLE *" value={title} onChangeText={setTitle} placeholder="e.g., Brooklyn Dubplate & Sound Clash" />
              <Field label="FLYER HEADLINE" value={flyerHeadline} onChangeText={setFlyerHeadline} placeholder="e.g., BROOKLYN CLASH" />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>COUNTRY</Text>
                <View style={styles.inlinePills}>
                  {COUNTRIES.map((c) => (
                    <Pressable
                      key={c}
                      onPress={() => setCountry(c)}
                      style={[styles.choicePill, country === c && styles.choicePillActive]}
                    >
                      <Text
                        style={[styles.choicePillText, country === c && styles.choicePillTextActive]}
                      >
                        {c}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <Field
                label="CITY / PARISH / STATE *"
                value={location}
                onChangeText={setLocation}
                placeholder="e.g., Kingston, St. Andrew, Jamaica"
              />
              <Field
                label="VENUE NAME"
                value={venueName}
                onChangeText={setVenueName}
                placeholder="e.g., Flatbush Sound Arena"
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>WHEN</Text>
                <View style={styles.inlinePills}>
                  {WHEN_CHOICES.map((w) => (
                    <Pressable
                      key={w.value}
                      onPress={() => handleWhenSelect(w.value)}
                      style={[styles.choicePill, when === w.value && styles.choicePillActive]}
                    >
                      <Text
                        style={[
                          styles.choicePillText,
                          when === w.value && styles.choicePillTextActive,
                        ]}
                      >
                        {w.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <Field
                label="DATE & TIME"
                value={dateLabel}
                onChangeText={handleDateLabelChange}
                placeholder="e.g., Tonight • Doors 10:00 PM"
              />
              <Field
                label="DOORS / START TIME"
                value={doorsTime}
                onChangeText={setDoorsTime}
                placeholder="e.g., 10:00 PM"
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>CATEGORY</Text>
                <View style={styles.inlinePills}>
                  {CATEGORIES.map((cat) => (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={[styles.choicePill, category === cat && styles.choicePillActive]}
                    >
                      <Text
                        style={[
                          styles.choicePillText,
                          category === cat && styles.choicePillTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <Field
                label="PRICE / ADMISSION"
                value={price}
                onChangeText={setPrice}
                placeholder="e.g., $40 Door or $2,000 JMD"
              />
              <Field
                label="TICKET DETAILS"
                value={ticketDetails}
                onChangeText={setTicketDetails}
                placeholder="e.g., Early Bird $25, VIP Cabanas available"
              />
              <Field
                label="SOUND SYSTEM / LINEUP"
                value={sound}
                onChangeText={setSound}
                placeholder="e.g., Stone Love / Bass Odyssey"
              />
              <Field
                label="ORGANIZER / PROMOTER"
                value={organizer}
                onChangeText={setOrganizer}
                placeholder="e.g., Flex Nation Entertainment"
              />
              <Field
                label="AGE LIMIT"
                value={ageLimit}
                onChangeText={setAgeLimit}
                placeholder="e.g., 21+ with ID or 18+"
              />
              <Field
                label="DRESS CODE"
                value={dressCode}
                onChangeText={setDressCode}
                placeholder="e.g., Fresh Dancehall Streetwear or All White"
              />
              <Field
                label="EVENT SUMMARY / DESCRIPTION"
                value={description}
                onChangeText={setDescription}
                placeholder="Concise 1–2 sentence event summary..."
                multiline
              />

              <Pressable
                onPress={handlePublish}
                style={({ pressed }) => [styles.publishBtn, pressed && { opacity: 0.92 }]}
              >
                <Ionicons name="flame" size={18} color="#ffffff" />
                <Text style={styles.publishBtnText}>Publish Event to Live Feed</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.sectionWrap}>
            {PROMOTER_PLANS.map((plan) => {
              const isSelected = selectedPlanId === plan.id;
              return (
                <View
                  key={plan.id}
                  style={[styles.tierCard, plan.popular && styles.tierCardPopular]}
                >
                  <View style={styles.tierTopRow}>
                    <Text style={[styles.tierName, plan.popular && styles.tierNamePopular]}>
                      {plan.badge ? `${plan.badge} • ` : ''}
                      {plan.name}
                    </Text>
                    {isSelected ? (
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>ACTIVE</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.priceRow}>
                    <Text style={styles.tierPrice}>${plan.price}</Text>
                    <Text style={styles.tierPeriod}>/ mo</Text>
                  </View>

                  <View style={styles.featuresList}>
                    {plan.features.map((feat) => (
                      <View key={feat} style={styles.featureRow}>
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={plan.popular ? THEME.red : THEME.green}
                        />
                        <Text style={styles.featureText}>{feat}</Text>
                      </View>
                    ))}
                  </View>

                  <Pressable
                    onPress={() => setCheckoutPlan(plan)}
                    style={({ pressed }) => [
                      styles.tierBtn,
                      plan.popular && styles.tierBtnPopular,
                      pressed && { opacity: 0.9 },
                    ]}
                  >
                    <Text style={styles.tierBtnText}>
                      {isSelected ? 'Manage Plan' : plan.ctaLabel}
                    </Text>
                  </Pressable>
                </View>
              );
            })}

            <View style={styles.payNoteCard}>
              <Ionicons name="card-outline" size={18} color={THEME.muted} />
              <Text style={styles.payNoteText}>
                Flexible payment options supported: Credit/Debit Card, Zelle, Western Union, and
                Cash.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Plan Checkout Modal */}
      <Modal
        visible={checkoutPlan !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCheckoutPlan(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCheckoutPlan(null)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {checkoutPlan?.name} — ${checkoutPlan?.price}/mo
              </Text>
              <Pressable onPress={() => setCheckoutPlan(null)} hitSlop={8}>
                <Ionicons name="close" size={22} color={THEME.muted} />
              </Pressable>
            </View>

            <Text style={styles.modalSub}>Choose your preferred payment method:</Text>

            <View style={styles.payMethodList}>
              {PAYMENT_METHODS.map((method) => {
                const active = paymentMethod === method;
                return (
                  <Pressable
                    key={method}
                    onPress={() => setPaymentMethod(method)}
                    style={[styles.payRow, active && styles.payRowActive]}
                  >
                    <Text style={[styles.payRowText, active && styles.payRowTextActive]}>
                      {method}
                    </Text>
                    {active ? (
                      <Ionicons name="checkmark-circle" size={20} color={THEME.red} />
                    ) : (
                      <Ionicons name="ellipse-outline" size={20} color={THEME.borderStrong} />
                    )}
                  </Pressable>
                );
              })}
            </View>

            <Pressable onPress={handleConfirmPlan} style={styles.confirmBtn}>
              <Text style={styles.confirmBtnText}>Confirm {checkoutPlan?.name}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  multiline?: boolean;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={THEME.subtle}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.inputMultiline]}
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
    paddingBottom: 36,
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
    backgroundColor: THEME.red,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.muted,
  },
  segmentTextActive: {
    color: '#ffffff',
  },
  sectionWrap: {
    paddingHorizontal: 16,
    marginTop: 14,
    gap: 14,
  },
  aiCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 14,
    gap: 10,
    ...CARD_SHADOW,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.greenSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: THEME.radiusPill,
  },
  aiBadgeText: {
    color: THEME.green,
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  aiHint: {
    fontSize: 11.5,
    color: THEME.subtle,
    fontWeight: '600',
  },
  aiInput: {
    minHeight: 78,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 10,
    padding: 11,
    fontSize: 13.5,
    color: THEME.ink,
    backgroundColor: THEME.bg,
  },
  sampleRow: {
    gap: 8,
  },
  sampleChip: {
    backgroundColor: THEME.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: THEME.radiusPill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  sampleChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: THEME.inkSecondary,
  },
  aiBtn: {
    backgroundColor: THEME.green,
    borderRadius: 10,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  aiBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.greenSoft,
    padding: 9,
    borderRadius: 9,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: THEME.green,
  },
  previewWrap: {
    gap: 8,
  },
  previewLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewHint: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.subtle,
  },
  blockLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: THEME.muted,
    letterSpacing: 0.5,
  },
  previewFlyerImageWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: THEME.ink,
  },
  previewFlyerImage: {
    borderRadius: 14,
  },
  previewFlyer: {
    height: 168,
    borderRadius: 14,
    padding: 14,
    justifyContent: 'space-between',
  },
  uploadRow: {
    flexDirection: 'row',
    gap: 8,
  },
  uploadBtn: {
    flex: 1,
    backgroundColor: THEME.ink,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  uploadBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  removeFlyerBtn: {
    backgroundColor: THEME.redSoft,
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  removeFlyerText: {
    color: THEME.red,
    fontSize: 12.5,
    fontWeight: '800',
  },
  previewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewCat: {
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  previewCatText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  previewFeatured: {
    backgroundColor: THEME.gold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  previewFeaturedText: {
    color: '#111827',
    fontSize: 10,
    fontWeight: '900',
  },
  previewHeadline: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themePill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
    alignItems: 'center',
  },
  themePillActive: {
    backgroundColor: THEME.ink,
    borderColor: THEME.ink,
  },
  themePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.ink,
  },
  themePillTextActive: {
    color: '#ffffff',
  },
  formCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 15,
    gap: 12,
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
  input: {
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: THEME.ink,
    backgroundColor: THEME.surface,
  },
  inputMultiline: {
    minHeight: 82,
    fontWeight: '500',
    lineHeight: 20,
  },
  inlinePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radiusPill,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    backgroundColor: THEME.bg,
  },
  choicePillActive: {
    backgroundColor: THEME.ink,
    borderColor: THEME.ink,
  },
  choicePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  choicePillTextActive: {
    color: '#ffffff',
  },
  publishBtn: {
    marginTop: 6,
    backgroundColor: THEME.red,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  publishBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
  tierCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    padding: 18,
    gap: 10,
    ...CARD_SHADOW,
  },
  tierCardPopular: {
    borderWidth: 2,
    borderColor: THEME.red,
    backgroundColor: THEME.redSoft,
  },
  tierTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tierName: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: THEME.muted,
    letterSpacing: 0.4,
  },
  tierNamePopular: {
    color: THEME.red,
  },
  activeBadge: {
    backgroundColor: THEME.green,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  activeBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  tierPrice: {
    fontSize: 30,
    fontWeight: '900',
    color: THEME.ink,
  },
  tierPeriod: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.muted,
  },
  featuresList: {
    gap: 8,
    marginVertical: 4,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    fontSize: 13.5,
    color: THEME.inkSecondary,
    fontWeight: '600',
    flex: 1,
  },
  tierBtn: {
    marginTop: 6,
    backgroundColor: THEME.ink,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tierBtnPopular: {
    backgroundColor: THEME.red,
  },
  tierBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
  },
  payNoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 14,
  },
  payNoteText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: THEME.muted,
    lineHeight: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    paddingBottom: 30,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: THEME.ink,
  },
  modalSub: {
    fontSize: 13.5,
    color: THEME.muted,
  },
  payMethodList: {
    gap: 8,
  },
  payRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.bg,
  },
  payRowActive: {
    borderColor: THEME.red,
    backgroundColor: THEME.redSoft,
  },
  payRowText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  payRowTextActive: {
    color: THEME.red,
  },
  confirmBtn: {
    backgroundColor: THEME.red,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
});
