import { Platform } from 'react-native';

export const T = {
  mode: 'light' as const,
  bg: '#F5F7FA',
  bgWash: '#EBF2FA',
  bgGradient: ['#B8D8F8', '#DCEBFA', '#F5F7FA'] as [string, string, string],
  skyGradient: ['#1464C4', '#2F84E3', '#6CB1F5', '#A9D3FB'] as [string, string, string, string],
  card: '#FFFFFF',
  cardStrong: '#1668C4',
  border: '#EAEEF4',
  grid: '#E5E9F0',
  text: '#111827',
  textSecondary: '#374151',
  muted: '#6B7280',
  navMuted: '#8A94A6',
  accent: '#D92B2B',
  onAccent: '#FFFFFF',
  sun: '#FF5A47',
  sunWarm: '#F59E0B',
  cloud: '#60A5FA',
  primary: '#D92B2B',
  onPrimary: '#FFFFFF',
  ok: '#22C55E',
  okBg: '#E6F7ED',
  okText: '#15803D',
  alertBg: '#FEF2F2',
  alertFg: '#991B1B',
  bar: '#FFFFFF',
  chip: '#FFFFFF',
  chipText: '#374151',
  chipOn: '#D92B2B',
  chipOnText: '#FFFFFF',
  link: '#2563EB',
  radius: 20,
  shadow: Platform.select({
    ios: { shadowColor: '#0F172A', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
    android: { elevation: 2 },
    default: { boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)' } as object,
  }),
};

export const isIOS = Platform.OS === 'ios';

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  heavy: 'Inter_800ExtraBold',
};

export const FREE_PLACES = 3;
