import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

interface BrandHeaderProps {
  showSubmitButton?: boolean;
}

export const BrandHeader = memo(function BrandHeader({ showSubmitButton = true }: BrandHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();

  return (
    <View style={[styles.wrapper, { paddingTop: Math.max(insets.top, 10) }]}>
      {/* Persistent Top Login / Registration Bar */}
      <View style={styles.authBar}>
        {user ? (
          <>
            <View style={styles.userPill}>
              <Ionicons name="person-circle" size={15} color={THEME.green} />
              <Text style={styles.userName} numberOfLines={1}>
                {user.displayName}
              </Text>
            </View>
            <Pressable onPress={() => signOut()} hitSlop={8} style={styles.authAction}>
              <Ionicons name="log-out-outline" size={14} color={THEME.muted} />
              <Text style={styles.authLink}>Sign Out</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.authPromoText} numberOfLines={1}>
              Promoters & Fans
            </Text>
            <View style={styles.authActions}>
              <Pressable
                onPress={() => router.push('/login')}
                hitSlop={8}
                style={styles.authAction}
                accessibilityRole="button"
                accessibilityLabel="Sign in"
              >
                <Ionicons name="log-in-outline" size={14} color={THEME.ink} />
                <Text style={styles.authLinkStrong}>Sign In</Text>
              </Pressable>
              <Text style={styles.authDivider}>•</Text>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/login', params: { mode: 'register' } })
                }
                hitSlop={8}
                style={styles.authAction}
                accessibilityRole="button"
                accessibilityLabel="Register account"
              >
                <Text style={styles.authRegisterLink}>Register</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>

      {/* Brand & Quick Submit Row */}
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
});

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    paddingBottom: 10,
    paddingHorizontal: 16,
    gap: 8,
  },
  authBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: THEME.surfaceMuted,
  },
  authPromoText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: THEME.subtle,
    flexShrink: 1,
  },
  authActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  authAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authLink: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.muted,
  },
  authLinkStrong: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.ink,
  },
  authRegisterLink: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.red,
  },
  authDivider: {
    fontSize: 12,
    color: THEME.borderStrong,
  },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    marginRight: 8,
  },
  userName: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.ink,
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
