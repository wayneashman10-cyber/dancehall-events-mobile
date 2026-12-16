import { Platform } from 'react-native';

export const THEME = {
  bg: '#f8fafc',
  surface: '#ffffff',
  surfaceMuted: '#f1f5f9',
  ink: '#0f172a',
  inkSecondary: '#334155',
  muted: '#475569',
  subtle: '#64748b',
  border: '#e2e8f0',
  borderStrong: '#cbd5e1',
  red: '#dc2626',
  redDark: '#b91c1c',
  redSoft: '#fef2f2',
  green: '#15803d',
  greenSoft: '#dcfce7',
  gold: '#f59e0b',
  goldSoft: '#fef3c7',
  radius: 14,
  radiusLg: 18,
  radiusPill: 999,
} as const;

export const FLYER_GRADIENTS: Record<string, readonly [string, string, string]> = {
  default: ['#14532d', '#0f172a', '#991b1b'],
  'alt-2': ['#7f1d1d', '#1e1b4b', '#15803d'],
  'alt-3': ['#065f46', '#0f172a', '#b45309'],
  'alt-4': ['#111827', '#7f1d1d', '#b45309'],
};

export const CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  android: {
    elevation: 3,
  },
  default: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
});
