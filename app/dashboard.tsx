import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, WebViewNavigation } from 'react-native-webview';

import { THEME } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

const WP_SITE_BASE = 'https://dancehallevents.com';
const DASHBOARD_URL = `${WP_SITE_BASE}/user-dashboard/`;
const WEB_TICKET_URL = `${WP_SITE_BASE}/wp-json/dhe/v1/auth/web-ticket`;

async function resolveDashboardUrl(
  token: string | undefined,
  authMethod: 'dhe_login' | 'app_password' | undefined
): Promise<string> {
  if (!token) return DASHBOARD_URL;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const authHeader =
      authMethod === 'app_password' ? `Basic ${token}` : `Bearer ${token}`;

    const res = await fetch(WEB_TICKET_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify({ redirect_to: DASHBOARD_URL }),
      signal: controller.signal,
    });

    if (!res.ok) return DASHBOARD_URL;

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const loginUrl = typeof data.login_url === 'string' ? data.login_url.trim() : '';
    if (
      loginUrl &&
      /^https:\/\/(?:www\.)?dancehallevents\.com\//i.test(loginUrl)
    ) {
      return loginUrl;
    }
    return DASHBOARD_URL;
  } catch {
    return DASHBOARD_URL;
  } finally {
    clearTimeout(timer);
  }
}

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const webViewRef = useRef<WebView<{}>>(null);

  const [targetUrl, setTargetUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [canGoBackInWebView, setCanGoBackInWebView] = useState(false);

  const initDashboardUrl = useCallback(async () => {
    setHasError(false);
    setIsLoading(true);
    const resolved = await resolveDashboardUrl(user?.token, user?.authMethod);
    setTargetUrl(resolved);
  }, [user?.token, user?.authMethod]);

  useEffect(() => {
    let active = true;
    setHasError(false);
    setIsLoading(true);
    resolveDashboardUrl(user?.token, user?.authMethod).then((resolved) => {
      if (active) {
        setTargetUrl(resolved);
      }
    });
    return () => {
      active = false;
    };
  }, [user?.token, user?.authMethod]);

  const handleBackToApp = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [router]);

  const handleWebBack = useCallback(() => {
    if (canGoBackInWebView) {
      webViewRef.current?.goBack();
    }
  }, [canGoBackInWebView]);

  const handleReload = useCallback(() => {
    setHasError(false);
    if (targetUrl) {
      setIsLoading(true);
      webViewRef.current?.reload();
    } else {
      initDashboardUrl();
    }
  }, [targetUrl, initDashboardUrl]);

  const handleNavStateChange = useCallback((navState: WebViewNavigation) => {
    setCanGoBackInWebView(navState.canGoBack);
  }, []);

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
      {/* Top Safe-Area Dashboard Bar */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) }]}>
        <Pressable
          onPress={handleBackToApp}
          hitSlop={8}
          style={({ pressed }) => [styles.backAppBtn, pressed && { opacity: 0.78 }]}
          accessibilityRole="button"
          accessibilityLabel="Back to App"
        >
          <Ionicons name="arrow-back" size={18} color={THEME.ink} />
          <Text style={styles.backAppText}>Back</Text>
        </Pressable>

        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            My Dashboard
          </Text>
          {user?.displayName ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {user.displayName}
            </Text>
          ) : null}
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={handleWebBack}
            disabled={!canGoBackInWebView}
            hitSlop={8}
            style={({ pressed }) => [
              styles.iconBtn,
              !canGoBackInWebView && styles.iconBtnDisabled,
              pressed && canGoBackInWebView && { opacity: 0.7 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Previous dashboard page"
          >
            <Ionicons
              name="chevron-back"
              size={19}
              color={canGoBackInWebView ? THEME.ink : THEME.borderStrong}
            />
          </Pressable>

          <Pressable
            onPress={handleReload}
            hitSlop={8}
            style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel="Reload dashboard"
          >
            <Ionicons name="refresh" size={18} color={THEME.ink} />
          </Pressable>
        </View>
      </View>

      {/* Main WebView / Error Area */}
      <View style={styles.webWrap}>
        {hasError ? (
          <View style={styles.errorBox}>
            <Ionicons name="cloud-offline-outline" size={40} color={THEME.subtle} />
            <Text style={styles.errorTitle}>Unable to load your dashboard</Text>
            <Text style={styles.errorSub}>
              Check your internet connection and tap Retry to reload DancehallEvents.com.
            </Text>
            <View style={styles.errorActions}>
              <Pressable
                onPress={initDashboardUrl}
                style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.88 }]}
                accessibilityRole="button"
              >
                <Ionicons name="refresh" size={16} color="#ffffff" />
                <Text style={styles.retryBtnText}>Retry</Text>
              </Pressable>
              <Pressable
                onPress={handleBackToApp}
                style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryBtnText}>Back to App</Text>
              </Pressable>
            </View>
          </View>
        ) : targetUrl ? (
          <WebView<{}>
            ref={webViewRef}
            source={{ uri: targetUrl }}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            sharedCookiesEnabled={true}
            thirdPartyCookiesEnabled={true}
            startInLoadingState={true}
            pullToRefreshEnabled={true}
            allowsBackForwardNavigationGestures={true}
            setSupportMultipleWindows={false}
            onNavigationStateChange={handleNavStateChange}
            onLoadStart={() => setIsLoading(true)}
            onLoadEnd={() => setIsLoading(false)}
            onError={() => {
              setIsLoading(false);
              setHasError(true);
            }}
            style={styles.webview}
          />
        ) : null}

        {isLoading && !hasError ? (
          <View style={styles.loadingOverlay} pointerEvents="none">
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color={THEME.red} />
              <Text style={styles.loadingText}>Loading your dashboard…</Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 10,
  },
  backAppBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: THEME.surfaceMuted,
  },
  backAppText: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.ink,
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '900',
    color: THEME.ink,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.green,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: THEME.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnDisabled: {
    opacity: 0.45,
  },
  webWrap: {
    flex: 1,
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(248, 250, 252, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 24,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: THEME.inkSecondary,
  },
  errorBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: THEME.ink,
    textAlign: 'center',
  },
  errorSub: {
    fontSize: 13.5,
    color: THEME.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  errorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.red,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
  },
  secondaryBtn: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  secondaryBtnText: {
    color: THEME.ink,
    fontSize: 13.5,
    fontWeight: '800',
  },
});
