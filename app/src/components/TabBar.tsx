import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT, type Key } from '../i18n';
import { font, isIOS, T } from '../theme';
import { Icon, IconName } from './Icon';

const LABELS: Record<string, { label: Key; icon: IconName }> = {
  index: { label: 'tab.today', icon: 'today' },
  radar: { label: 'tab.radar', icon: 'radar' },
  alerts: { label: 'tab.alerts', icon: 'alerts' },
  places: { label: 'tab.places', icon: 'places' },
  settings: { label: 'tab.settings', icon: 'settings' },
};

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const t = useT();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8), height: 64 + Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, index) => {
        const meta = LABELS[route.name];
        const focused = state.index === index;
        const color = focused ? T.accent : T.navMuted;
        const onPress = () => {
          if (isIOS) void Haptics.selectionAsync();
          if (!focused) navigateToTab(route.key);
        };
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={t(meta.label)} accessibilityState={{ selected: focused }} onPress={onPress} style={styles.item}>
            <Icon name={meta.icon} size={22} color={color} strokeWidth={focused ? 2.2 : 1.7} />
            <Text style={{ fontFamily: focused ? font.bold : font.medium, fontSize: 11, color }}>{t(meta.label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: T.bar,
    borderTopWidth: 1,
    borderTopColor: T.border,
    paddingTop: 6,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 48,
  },
});
