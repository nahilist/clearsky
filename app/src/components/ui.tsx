import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WeatherAlert } from '../shared/types';
import { font, T } from '../theme';
import { Icon } from './Icon';

export const TAB_BAR_SPACE = 88;

export function Screen({
  children,
  refreshing,
  onRefresh,
  tabs = true,
  scroll = true,
  wash = false,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  tabs?: boolean;
  scroll?: boolean;
  wash?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: insets.top + 10, paddingBottom: (tabs ? TAB_BAR_SPACE : 24) + insets.bottom };
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      {wash && <LinearGradient colors={T.bgGradient} locations={[0, 0.45, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 360 }} />}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, pad]}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={T.accent} colors={[T.accent]} /> : undefined}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, pad, { flex: 1 }]}>{children}</View>
      )}
    </View>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text accessibilityRole="header" style={[styles.title, style]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const base = [styles.card, T.shadow, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [...base, pressed && { opacity: 0.88 }]}>
      {children}
    </Pressable>
  );
}

export function Button({ title, onPress, kind = 'primary', loading, disabled }: { title: string; onPress: () => void; kind?: 'primary' | 'outline' | 'accent'; loading?: boolean; disabled?: boolean }) {
  const bg = kind === 'primary' ? T.primary : kind === 'accent' ? T.accent : T.card;
  const fg = kind === 'primary' ? T.onPrimary : kind === 'accent' ? T.onAccent : T.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.86 : 1 }, kind === 'outline' && { borderWidth: 1, borderColor: T.border }]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({ title, on, onPress, style }: { title: string; on?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: on ? T.chipOn : T.chip, borderWidth: 1, borderColor: on ? T.chipOn : T.border },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      <Text numberOfLines={1} style={{ fontFamily: font.semibold, fontSize: 13, color: on ? T.chipOnText : T.chipText }}>{title}</Text>
    </Pressable>
  );
}

export function AlertBanner({ alert, place, onPress }: { alert: WeatherAlert; place?: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${alert.title}. ${alert.summary}`}
      onPress={onPress}
      style={[styles.banner, { backgroundColor: T.alertBg, borderWidth: 1, borderColor: '#FECACA' }]}
    >
      <Icon name="warn" size={24} color={T.accent} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: T.alertFg }}>{alert.title}</Text>
        <Text style={{ fontFamily: font.medium, fontSize: 13, color: T.alertFg }}>
          {place ? `${place} · ` : ''}
          {alert.summary}
        </Text>
      </View>
    </Pressable>
  );
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' }) {
  return (
    <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: tone === 'error' ? T.alertBg : T.card, borderColor: tone === 'error' ? '#FECACA' : T.border }]}>
      <Text style={{ fontFamily: font.medium, fontSize: 13, color: tone === 'error' ? T.alertFg : T.muted }}>{children}</Text>
    </View>
  );
}

export function Skeleton({ h, w, r = 18 }: { h: number; w?: number | `${number}%`; r?: number }) {
  return <View style={{ height: h, width: w ?? '100%', borderRadius: r, backgroundColor: T.card, borderWidth: 1, borderColor: T.border }} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: 12 },
  title: { fontFamily: font.heavy, fontSize: 30, letterSpacing: -0.8, color: T.text, paddingHorizontal: 2, paddingTop: 4 },
  label: { fontFamily: font.bold, fontSize: 12, letterSpacing: 0.8, color: T.muted, textTransform: 'uppercase' },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: T.muted },
  card: { backgroundColor: T.card, borderRadius: T.radius, borderWidth: 1, borderColor: T.border, padding: 16, gap: 10 },
  button: { minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { fontFamily: font.bold, fontSize: 15 },
  chip: { minHeight: 36, paddingHorizontal: 16, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: T.radius },
  notice: { padding: 12, borderRadius: 14, borderWidth: 1 },
});
