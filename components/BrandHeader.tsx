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
      {/* Persistent Top Login / Registration + Promote Bar */}
      <View style={styles.authBar}>
        {user ? (
          <View style={styles.authLeftGroup}>
            <Pressable
              onPress={() => router.push('/dashboard')}
              hitSlop={6}
              style={({ pressed }) => [styles.userPill, pressed && { opacity: 0.78 }]}
              accessibilityRole="button"
              accessibilityLabel="Open My Dashboard"
            >
              <Ionicons name="person-circle" size={15} color={THEME.green} />
              <Text style={styles.userName} numberOfLines={1}>
                {user.displayName}
              </Text>
              <Ionicons name="chevron-forward" size={12} color={THEME.muted} />
            </Pressable>
            <Pressable onPress={() => signOut()} hitSlop={8} style={styles.authAction}>
              <Ionicons name="log-out-outline" size={14} color={THEME.muted} />
              <Text style={styles.authLink}>Sign Out</Text>
            </Pressable>
          </View>
        ) : (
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
        )}

        {showSubmitButton ? (
          <Pressable
            onPress={() => router.navigate('/promote')}
            style={({ pressed }) => [styles.promoteBtn, pressed && styles.submitBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Promote an event"
          >
            <Text style={styles.promoteText}>+ Promote</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Brand Row */}
      <View style={styles.inner}>
        <Pressable onPress={() => router.navigate('/')} style={styles.brandRow}>
          <Text style={styles.brandRed}>Dancehall</Text>
          <Text style={styles.brandGreen}>Events</Text>
          <Text style={styles.brandDot}>.com</Text>
        </Pressable>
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
    gap: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: THEME.surfaceMuted,
  },
  authLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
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
    flexShrink: 1,
  },
  userName: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.ink,
    flexShrink: 1,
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
  promoteBtn: {
    backgroundColor: THEME.red,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
  },
  submitBtnPressed: {
    backgroundColor: THEME.redDark,
    transform: [{ scale: 0.98 }],
  },
  promoteText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
  },
});
