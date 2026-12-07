import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { ObserveInteractiveMarker } from '../../lib/observe';
import { AtmosphericSky, Icon, WeatherGlyph } from '../../components/Icon';
import { AlertBanner, Body, Button, Card, Chip, Label, Notice, Screen, Skeleton } from '../../components/ui';
import { clock, hourLabel, useFmt, weekday } from '../../lib/format';
import { useAir, useForecast } from '../../lib/hooks';
import { useDeviceLocation } from '../../lib/location';
import { AdviceCard, AirCard, RainNow, SunMoonCard } from '../../components/cards';
import { allAlerts } from '../../lib/alertsFor';
import { useT } from '../../i18n';
import { dailyAdvice } from '../../shared/advice';
import { describeCode } from '../../shared/weather';
import { useActivePlace, useStore } from '../../store';
import { font, T } from '../../theme';

export default function Today() {
  const place = useActivePlace();
  const fmt = useFmt();
  const t = useT();
  const lang = useStore((s) => s.lang);
  const isPro = useStore((s) => s.isPro);
  const prefs = useStore((s) => s.prefs);
  const aq = useAir(place);
  const { forecast: f, isLoading, isError, error, isFetching, isCached, refetch } = useForecast(place);
  const { status, locate } = useDeviceLocation();
  const mutedUntil = useStore((s) => s.mutedUntil);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const muted = mutedUntil > now;

  if (!place) {
    return (
      <Screen wash>
        <Card style={{ gap: 14, marginTop: 40 }}>
          <Label>Welcome to ClearSky</Label>
          <Text style={{ fontFamily: font.bold, fontSize: 24, color: T.text }}>Where do you want the forecast?</Text>
          <Body>{status === 'denied' ? 'Location is off. Allow it in Settings, or search for a city instead.' : 'Allow location for rain alerts at your door, or search for a city.'}</Body>
          {status === 'denied' ? <Button title="Open system settings" onPress={() => void Linking.openSettings()} /> : <Button title="Use my location" onPress={() => void locate()} loading={status === 'loading'} />}
          <Button title="Search for a city" kind="outline" onPress={() => router.push('/places')} />
        </Card>
      </Screen>
    );
  }

  if (!f) {
    return (
      <Screen wash refreshing={isFetching} onRefresh={() => void refetch()}>
        <Skeleton h={28} w="50%" />
        <Skeleton h={120} w="60%" />
        <Skeleton h={130} />
        <Skeleton h={90} />
        {isError && !isLoading && (
          <Notice tone="error">
            Can&apos;t load the forecast. Pull down to try again.
            {__DEV__ && error ? `\n(${error instanceof Error ? error.message : String(error)})` : ''}
          </Notice>
        )}
      </Screen>
    );
  }

  const desc = describeCode(f.current.code, f.current.isDay);
  const day = f.daily[0];
  const nowIdx = Math.max(0, f.hourly.findIndex((h) => h.time.slice(0, 13) >= f.current.time.slice(0, 13)));
  const hours = f.hourly.slice(nowIdx, nowIdx + 6);
  const top = allAlerts(f, aq, { lang, isPro, prefs, placeId: place.id });
  const tips = dailyAdvice(f, aq, lang);
  const severe = top.find((a) => a.severity !== 'info');
  const rain = top.find((a) => a.kind === 'rain_soon');
  const ageMin = Math.round((now - f.fetchedAt) / 60000);

  return (
    <Screen wash refreshing={isFetching && !isLoading} onRefresh={() => void refetch()}>
      <ObserveInteractiveMarker params={{ hasForecast: true }} />

      {/* Top Bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Switch place" onPress={() => router.push('/places')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Icon name="places" size={18} color={T.text} strokeWidth={2} />
          <Text numberOfLines={1} style={{ fontFamily: font.semibold, fontSize: 16, color: T.text }}>
            {place.name}{place.sub ? `, ${place.sub.split(',')[0]}` : ''}
          </Text>
          <Icon name="chevronDown" size={16} color={T.muted} strokeWidth={2} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Alerts" onPress={() => router.push('/alerts')} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="alerts" size={20} color={T.text} strokeWidth={1.8} />
        </Pressable>
      </View>

      {/* Borderless Atmospheric Hero */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4, overflow: 'hidden' }}>
        <View style={{ gap: 2, zIndex: 1 }}>
          <Text accessibilityLabel={`${fmt.temp(f.current.temp)} ${desc.label}`} style={{ fontFamily: font.medium, fontSize: 68, lineHeight: 74, letterSpacing: -3, color: T.text, includeFontPadding: false }}>
            {fmt.temp(f.current.temp)}
          </Text>
          <Text style={{ fontFamily: font.medium, fontSize: 18, color: T.textSecondary }}>{desc.label}</Text>
          <Text style={{ fontFamily: font.regular, fontSize: 14, color: T.muted, marginTop: 2 }}>
            H: {fmt.temp(day.max)}   L: {fmt.temp(day.min)}
            {rain ? ` · ${rain.title}` : ''}
          </Text>
        </View>
        <View style={{ marginRight: -34, marginTop: -10 }} pointerEvents="none">
          <AtmosphericSky width={210} height={145} showPlane={false} />
        </View>
      </View>

      {/* Segmented Pills */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Chip title="Today" on style={{ flex: 1 }} />
        <Chip title="Week" onPress={() => router.push('/hourly')} style={{ flex: 1 }} />
        <Chip title="Month" onPress={() => router.push('/hourly')} style={{ flex: 1 }} />
      </View>

      {(isError || isCached || ageMin > 30) && (
        <Notice tone={isError ? 'error' : 'info'}>{isError ? `Offline. Showing the forecast from ${ageMin} min ago.` : `Updated ${ageMin} min ago.`}</Notice>
      )}

      {severe && !muted && <AlertBanner alert={severe} onPress={() => router.push({ pathname: '/alert/[id]', params: { id: `${place.id}|${severe.key}` } })} />}

      {/* Hourly Strip Card */}
      <Card onPress={() => router.push('/hourly')} label={t('today.hourly')} style={{ padding: 10, backgroundColor: 'rgba(255,255,255,0.85)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {hours.map((h, i) => (
            <View
              key={h.time}
              style={[
                { alignItems: 'center', gap: 8, flex: 1, paddingVertical: 10 },
                i === 0 && [
                  { backgroundColor: T.card, borderRadius: 16, borderWidth: 1, borderColor: T.border },
                  T.shadow,
                ],
              ]}
            >
              <Text style={{ fontFamily: i === 0 ? font.semibold : font.regular, fontSize: 12, color: i === 0 ? T.text : T.muted }}>
                {i === 0 ? t('today.now') : hourLabel(h.time)}
              </Text>
              <WeatherGlyph glyph={describeCode(h.code, h.isDay).glyph} size={26} />
              <Text style={{ fontFamily: font.semibold, fontSize: 15, color: T.text }}>{fmt.temp(h.temp)}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* 4-Column Metrics Card */}
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14 }}>
        <MetricCol icon="wind" value={fmt.wind(f.current.wind)} label={t('today.wind')} />
        <MetricCol icon="droplet" value={`${Math.round(f.current.humidity)}%`} label={t('today.humidity')} />
        <MetricCol icon="today" value={`${Math.round(day.uvMax)}`} label={t('today.uv')} />
        <MetricCol icon="sunset" value={clock(day.sunset)} label="Sunset" />
      </Card>

      {aq && <AirCard aq={aq} />}
      <RainNow f={f} />
      {tips.length > 0 && <AdviceCard tips={tips} />}

      {/* Daily Forecast Card */}
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 16, color: T.text }}>{t('today.tenDay')}</Text>
          <Text onPress={() => router.push('/hourly')} accessibilityRole="link" style={{ fontFamily: font.semibold, fontSize: 13, color: T.link }}>See all</Text>
        </View>
        {f.daily.map((d) => {
          const dDesc = describeCode(d.code);
          return (
            <View key={d.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderTopWidth: 1, borderTopColor: T.border }}>
              <Text style={{ width: 56, fontFamily: font.medium, fontSize: 14, color: T.text }}>{weekday(d.date, f.current.time)}</Text>
              <WeatherGlyph glyph={dDesc.glyph} size={24} />
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.regular, fontSize: 13, color: T.textSecondary }}>{dDesc.label}</Text>
              <Text style={{ fontFamily: font.semibold, fontSize: 15, color: T.text }}>{fmt.temp(d.max)}</Text>
              <Text style={{ width: 34, textAlign: 'right', fontFamily: font.regular, fontSize: 14, color: T.muted }}>{fmt.temp(d.min)}</Text>
            </View>
          );
        })}
      </Card>

      <SunMoonCard day={day} />
      <Footer />
    </Screen>
  );
}

function MetricCol({ icon, value, label }: { icon: 'wind' | 'droplet' | 'today' | 'sunset'; value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={18} color={T.muted} strokeWidth={1.7} />
      <Text numberOfLines={1} style={{ fontFamily: font.semibold, fontSize: 14, color: T.text }}>{value}</Text>
      <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 11, color: T.muted }}>{label}</Text>
    </View>
  );
}

function Footer() {
  const t = useT();
  const link = { fontFamily: font.semibold, fontSize: 13, color: T.link, padding: 8 } as const;
  return (
    <View style={{ alignItems: 'center', paddingTop: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
        <Text onPress={() => router.push('/hourly')} accessibilityRole="link" style={link}>{t('today.hourly')}</Text>
        <Text onPress={() => router.push('/share')} accessibilityRole="link" style={link}>{t('today.share')}</Text>
        <Text onPress={() => router.push('/widgets')} accessibilityRole="link" style={link}>{t('today.widgets')}</Text>
      </View>
      <Text style={{ fontFamily: font.regular, fontSize: 11, color: T.muted }}>Forecast data by Open-Meteo.com · {t('today.noAds')}</Text>
    </View>
  );
}
