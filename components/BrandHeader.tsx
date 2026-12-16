import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { THEME } from '@/constants/theme';

interface BrandHeaderProps {
  showSubmitButton?: boolean;
}

export function BrandHeader({ showSubmitButton = true }: BrandHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrapper, { paddingTop: Math.max(insets.top, 10) }]}>
      <View style={styles.inner}>
        <Pressable onPress={() => router.navigate('/')} style={styles.brandRow}>
          <Text style={styles.brandRed}>Dancehall</Text>
          <Text style={styles.brandGreen}>Events</Text>
          <Text style={styles.brandDot}>.com</Text>
        </Pressable>

        {showSubmitButton ? (
          <Pressable
            onPress={() => router.navigate('/promote')}
            style={({ pressed }) => [styles.submitBtn, pressed && styles.submitBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Submit an event"
          >
            <Text style={styles.submitText}>+ Submit Event</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    paddingBottom: 10,
    paddingHorizontal: 16,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandRed: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
    color: THEME.red,
  },
  brandGreen: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
    color: THEME.green,
  },
  brandDot: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: THEME.ink,
  },
  submitBtn: {
    backgroundColor: THEME.red,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  submitBtnPressed: {
    backgroundColor: THEME.redDark,
    transform: [{ scale: 0.98 }],
  },
  submitText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
