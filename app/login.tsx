import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_SHADOW, THEME } from '@/constants/theme';
import {
  useAuth,
  WP_LOST_PASSWORD_URL,
  WP_REGISTER_WEB_URL,
} from '@/context/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { signIn, register, requestPasswordReset } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>(
    params.mode === 'register' ? 'register' : 'login'
  );
  const [loginInput, setLoginInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [useAppPassword, setUseAppPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [showBrowserFallback, setShowBrowserFallback] = useState(false);

  // Forgot password inline modal/panel state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotLogin, setForgotLogin] = useState('');
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [forgotStatus, setForgotStatus] = useState<{
    type: 'success' | 'error';
    text: string;
    showWebLink?: boolean;
  } | null>(null);

  const handleOpenForgot = () => {
    setForgotLogin(loginInput.trim());
    setForgotStatus(null);
    setForgotOpen(true);
  };

  const handleSendReset = async () => {
    if (forgotSubmitting) return;
    setForgotSubmitting(true);
    setForgotStatus(null);
    try {
      const res = await requestPasswordReset(forgotLogin);
      if (res.ok) {
        setForgotStatus({
          type: 'success',
          text: 'Check your email for a password reset link.',
          showWebLink: false,
        });
      } else {
        setForgotStatus({
          type: 'error',
          text: res.message,
          showWebLink: true,
        });
      }
    } finally {
      setForgotSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    setShowBrowserFallback(false);

    const handleClose = () => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    };

    try {
      if (mode === 'login') {
        const res = await signIn(loginInput, passwordInput, useAppPassword);
        if (res.ok) {
          handleClose();
        } else {
          setFeedback({ type: 'error', text: res.message });
          if (res.routeUnavailable && !useAppPassword) {
            setUseAppPassword(true);
          }
        }
      } else {
        const res = await register(loginInput, emailInput, passwordInput);
        if (res.ok) {
          handleClose();
        } else {
          setFeedback({ type: 'error', text: res.message });
          if (res.routeUnavailable) {
            setShowBrowserFallback(true);
          }
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: Math.max(insets.top, 14) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.topNav}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={styles.closeBtn}
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={22} color={THEME.ink} />
        </Pressable>
        <View style={styles.brandRow}>
          <Text style={styles.brandRed}>Dancehall</Text>
          <Text style={styles.brandGreen}>Events</Text>
          <Text style={styles.brandDot}>.com</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 28) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroText}>
          <Text style={styles.title}>
            {mode === 'login' ? 'Sign In to Your Account' : 'Create Promoter / Fan Account'}
          </Text>
          <Text style={styles.subtitle}>
            Sync your DancehallEvents.com WordPress profile, saved dances, and promoter listings.
          </Text>
        </View>

        {/* Sign In / Register Toggle */}
        <View style={styles.segmentWrap}>
          <Pressable
            onPress={() => {
              setMode('login');
              setFeedback(null);
              setShowBrowserFallback(false);
            }}
            style={[styles.segmentBtn, mode === 'login' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, mode === 'login' && styles.segmentTextActive]}>
              Sign In
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setMode('register');
              setForgotOpen(false);
              setFeedback(null);
              setShowBrowserFallback(false);
            }}
            style={[styles.segmentBtn, mode === 'register' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, mode === 'register' && styles.segmentTextActive]}>
              Register
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {mode === 'login' ? 'USERNAME OR EMAIL' : 'USERNAME'}
            </Text>
            <TextInput
              value={loginInput}
              onChangeText={setLoginInput}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType={mode === 'login' ? 'email-address' : 'default'}
              placeholder={mode === 'login' ? 'you@example.com or username' : 'choose_username'}
              placeholderTextColor={THEME.subtle}
              style={styles.input}
            />
          </View>

          {mode === 'register' ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>EMAIL ADDRESS</Text>
              <TextInput
                value={emailInput}
                onChangeText={setEmailInput}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder="you@example.com"
                placeholderTextColor={THEME.subtle}
                style={styles.input}
              />
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {mode === 'login' && useAppPassword ? 'WORDPRESS APPLICATION PASSWORD' : 'PASSWORD'}
            </Text>
            <TextInput
              value={passwordInput}
              onChangeText={setPasswordInput}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={
                mode === 'login' && useAppPassword
                  ? 'xxxx xxxx xxxx xxxx xxxx xxxx'
                  : 'Enter your password'
              }
              placeholderTextColor={THEME.subtle}
              style={styles.input}
            />
          </View>

          {mode === 'login' ? (
            <Pressable
              onPress={() => setUseAppPassword((prev) => !prev)}
              style={styles.appPassToggle}
            >
              <Ionicons
                name={useAppPassword ? 'checkbox' : 'square-outline'}
                size={18}
                color={useAppPassword ? THEME.green : THEME.subtle}
              />
              <Text style={styles.appPassText}>Use WordPress Application Password</Text>
            </Pressable>
          ) : null}

          {feedback ? (
            <View
              style={[
                styles.feedbackBox,
                feedback.type === 'error' ? styles.feedbackError : styles.feedbackSuccess,
              ]}
            >
              <Ionicons
                name={feedback.type === 'error' ? 'alert-circle' : 'checkmark-circle'}
                size={16}
                color={feedback.type === 'error' ? THEME.red : THEME.green}
              />
              <Text
                style={[
                  styles.feedbackText,
                  feedback.type === 'error' ? styles.feedbackTextError : styles.feedbackTextSuccess,
                ]}
              >
                {feedback.text}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={({ pressed }) => [
              styles.primaryBtn,
              submitting && { opacity: 0.75 },
              pressed && { opacity: 0.9 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons
                name={mode === 'login' ? 'log-in-outline' : 'person-add-outline'}
                size={18}
                color="#ffffff"
              />
            )}
            <Text style={styles.primaryBtnText}>
              {submitting
                ? mode === 'login'
                  ? 'Signing In...'
                  : 'Creating Account...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </Text>
          </Pressable>

          {mode === 'login' ? (
            <Pressable onPress={handleOpenForgot} style={styles.forgotLinkBtn} hitSlop={8}>
              <Text style={styles.forgotLinkText}>Forgot password?</Text>
            </Pressable>
          ) : null}

          {mode === 'register' && showBrowserFallback ? (
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(WP_REGISTER_WEB_URL)}
              style={styles.browserFallbackBtn}
            >
              <Ionicons name="open-outline" size={15} color={THEME.ink} />
              <Text style={styles.browserFallbackText}>Register on DancehallEvents.com</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Forgot Password Panel */}
        {mode === 'login' && forgotOpen ? (
          <View style={styles.forgotCard}>
            <View style={styles.forgotHeader}>
              <Text style={styles.forgotTitle}>Reset Your Password</Text>
              <Pressable onPress={() => setForgotOpen(false)} hitSlop={8}>
                <Ionicons name="close" size={18} color={THEME.muted} />
              </Pressable>
            </View>
            <Text style={styles.forgotSub}>
              Enter your WordPress username or email and we’ll send you a reset link.
            </Text>

            <TextInput
              value={forgotLogin}
              onChangeText={setForgotLogin}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="Username or email address"
              placeholderTextColor={THEME.subtle}
              style={styles.input}
            />

            <Pressable
              onPress={handleSendReset}
              disabled={forgotSubmitting}
              style={({ pressed }) => [
                styles.resetBtn,
                forgotSubmitting && { opacity: 0.75 },
                pressed && { opacity: 0.9 },
              ]}
            >
              {forgotSubmitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="mail-outline" size={16} color="#ffffff" />
              )}
              <Text style={styles.resetBtnText}>
                {forgotSubmitting ? 'Sending...' : 'Send Reset Link'}
              </Text>
            </Pressable>

            {forgotStatus ? (
              <View
                style={[
                  styles.feedbackBox,
                  forgotStatus.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
                ]}
              >
                <Ionicons
                  name={forgotStatus.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
                  size={16}
                  color={forgotStatus.type === 'success' ? THEME.green : THEME.red}
                />
                <Text
                  style={[
                    styles.feedbackText,
                    forgotStatus.type === 'success'
                      ? styles.feedbackTextSuccess
                      : styles.feedbackTextError,
                  ]}
                >
                  {forgotStatus.text}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(WP_LOST_PASSWORD_URL)}
              style={styles.browserFallbackBtn}
            >
              <Ionicons name="open-outline" size={15} color={THEME.ink} />
              <Text style={styles.browserFallbackText}>
                Open Reset Page in Browser (wp-login.php)
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    backgroundColor: THEME.surface,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: THEME.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandRed: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.red,
  },
  brandGreen: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.green,
  },
  brandDot: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.ink,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  heroText: {
    gap: 6,
    marginTop: 6,
  },
  title: {
    fontSize: 23,
    fontWeight: '900',
    color: THEME.ink,
    letterSpacing: -0.3,
  },
  subtitle: {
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
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: THEME.ink,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: THEME.muted,
  },
  segmentTextActive: {
    color: '#ffffff',
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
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
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '600',
    color: THEME.ink,
    backgroundColor: THEME.surface,
  },
  appPassToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  appPassText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.inkSecondary,
  },
  primaryBtn: {
    backgroundColor: THEME.red,
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  forgotLinkBtn: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  forgotLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.muted,
    textDecorationLine: 'underline',
  },
  forgotCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    padding: 16,
    gap: 10,
    ...CARD_SHADOW,
  },
  forgotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  forgotTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: THEME.ink,
  },
  forgotSub: {
    fontSize: 13,
    color: THEME.muted,
    lineHeight: 18,
  },
  resetBtn: {
    backgroundColor: THEME.ink,
    borderRadius: 10,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  resetBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 10,
    borderRadius: 10,
  },
  feedbackError: {
    backgroundColor: THEME.redSoft,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  feedbackSuccess: {
    backgroundColor: THEME.greenSoft,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 17,
  },
  feedbackTextError: {
    color: THEME.redDark,
  },
  feedbackTextSuccess: {
    color: THEME.green,
  },
  browserFallbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    backgroundColor: THEME.surfaceMuted,
  },
  browserFallbackText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.ink,
  },
});
