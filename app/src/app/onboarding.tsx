import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AtmosphericSky, Icon } from '../components/Icon';
import { Notice } from '../components/ui';
import { enablePush } from '../lib/push';
import { useStore } from '../store';
import { font, T } from '../theme';

type Step = 0 | 1 | 2;

const COPY: { title: string; body: string; cta: string }[] = [
  { title: "A Clearer\nView of\nWhat's Next.", body: 'Real-time weather.\nBetter plans. Brighter days.', cta: "Let's get started" },
  { title: 'Weather\nWhere\nYou Are.', body: 'Used only for local forecasts and rain alerts. Never sold or tracked.', cta: 'Use my location' },
  { title: 'Alerts\nBefore\nIt Rains.', body: 'Severe weather warnings stay free and bypass quiet hours.', cta: 'Turn on alerts' },
];

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>(0);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const finish = useStore((s) => s.setOnboarded);
  const setPrefs = useStore((s) => s.setPrefs);
  const c = COPY[step];

  const next = () => (step < 2 ? setStep((step + 1) as Step) : finish());

  const askLocation = async () => {
    setBusy(true);
    try {
      const r = await Location.requestForegroundPermissionsAsync();
      if (r.status !== 'granted') setNote('No problem. You can search for a city instead and turn location on later in Settings.');
      next();
    } finally {
      setBusy(false);
    }
  };

  const askNotifications = async () => {
    setBusy(true);
    try {
      const token = await enablePush();
      if (!token) {
        setPrefs({ severe: false, rainSoon: false });
        setNote('Alerts are off for now. You can turn them on any time in Settings.');
      }
      finish();
    } finally {
      setBusy(false);
    }
  };

  const onPrimary = () => {
    if (step === 0) next();
    else if (step === 1) void askLocation();
    else void askNotifications();
  };

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="light" />
      <LinearGradient colors={T.skyGradient} locations={[0, 0.35, 0.72, 1]} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={styles.skyBackdrop}>
        <AtmosphericSky width={420} height={290} />
      </View>
      <View style={{ flex: 1, paddingTop: insets.top + 36, paddingBottom: Math.max(insets.bottom, 20) + 12, paddingHorizontal: 26, justifyContent: 'space-between' }}>
        <View style={{ gap: 14 }}>
          <Text accessibilityRole="header" style={styles.headline}>{c.title}</Text>
          <Text style={styles.sub}>{c.body}</Text>
          {note && <Notice>{note}</Notice>}
        </View>

        <View style={{ gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onPrimary}
            style={({ pressed }) => [styles.pillCta, T.shadow, pressed && { opacity: 0.92 }]}
          >
            <Text style={styles.pillText}>{c.cta}</Text>
            <View style={styles.arrowCircle}>
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <Icon name="arrowRight" size={20} color="#FFFFFF" strokeWidth={2.2} />}
            </View>
          </Pressable>
          {step > 0 && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                if (step === 2) setPrefs({ severe: false, rainSoon: false });
                next();
              }}
              style={{ alignItems: 'center', paddingVertical: 8 }}
            >
              <Text style={{ fontFamily: font.semibold, fontSize: 14, color: '#1E3A5F' }}>Not now</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skyBackdrop: {
    position: 'absolute',
    left: -20,
    right: -20,
    bottom: 64,
    alignItems: 'center',
  },
  headline: {
    fontFamily: font.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
    color: '#FFFFFF',
  },
  sub: {
    fontFamily: font.regular,
    fontSize: 15,
    lineHeight: 22,
    color: 'rgba(255,255,255,0.88)',
  },
  pillCta: {
    height: 60,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    paddingLeft: 24,
    paddingRight: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pillText: {
    fontFamily: font.semibold,
    fontSize: 16,
    color: '#111827',
  },
  arrowCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#D92B2B',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
