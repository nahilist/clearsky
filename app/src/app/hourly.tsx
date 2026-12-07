import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BarChart, LineChart } from '../components/Charts';
import { Icon, WeatherGlyph } from '../components/Icon';
import { Body, Card, Chip, Screen } from '../components/ui';
import { useT } from '../i18n';
import { hourLabel, toTemp, toWind, useFmt } from '../lib/format';
import { useForecast } from '../lib/hooks';
import { nextHours } from '../shared/alerts';
import { describeCode } from '../shared/weather';
import { useActivePlace, useStore } from '../store';
import { font, T } from '../theme';

type Mode = 'temp' | 'rain' | 'wind' | 'uv';

function formatShortDate(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export default function Hourly() {
  const t = useT();
  const fmt = useFmt();
  const place = useActivePlace();
  const units = useStore((s) => s.units);
  const { forecast: f } = useForecast(place);
  const [mode, setMode] = useState<Mode>('temp');
  const [showAllDays, setShowAllDays] = useState(false);

  const hours = f ? nextHours(f, 24) : [];
  const labels = hours.map((h) => hourLabel(h.time));

  const series = {
    temp: hours.map((h) => toTemp(h.temp, units.temp)),
    rain: hours.map((h) => Math.round(h.precip * 10) / 10),
    wind: hours.map((h) => toWind(h.gust, units.wind)),
    uv: hours.map((h) => Math.round(h.uv * 10) / 10),
  };
  const v = series[mode];
  const desc = f ? describeCode(f.current.code, f.current.isDay) : null;
  const visibleDays = f ? (showAllDays ? f.daily : f.daily.slice(0, 4)) : [];
  const todayIso = f?.current.time.slice(0, 10) ?? '';

  return (
    <Screen tabs={false}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 40, height: 40, alignItems: 'flex-start', justifyContent: 'center' }}>
          <Icon name="back" size={22} color={T.text} strokeWidth={2.2} />
        </Pressable>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text numberOfLines={1} style={{ fontFamily: font.semibold, fontSize: 16, color: T.text }}>
            {place ? `${place.name}${place.sub ? `, ${place.sub.split(',')[0]}` : ''}` : t('hourly.title')}
          </Text>
          {f?.daily[0]?.date && (
            <Text style={{ fontFamily: font.regular, fontSize: 12, color: T.muted, marginTop: 1 }}>
              {formatShortDate(f.daily[0].date)}
            </Text>
          )}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Share forecast" onPress={() => router.push('/share')} style={{ width: 40, height: 40, alignItems: 'flex-end', justifyContent: 'center' }}>
          <Icon name="more" size={20} color={T.text} strokeWidth={2.2} />
        </Pressable>
      </View>

      {/* Hero Summary */}
      {f && desc && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, paddingVertical: 10 }}>
          <WeatherGlyph glyph={desc.glyph} size={64} />
          <View>
            <Text style={{ fontFamily: font.medium, fontSize: 48, lineHeight: 52, letterSpacing: -2, color: T.text }}>
              {toTemp(f.current.temp, units.temp)}°
            </Text>
            <Text style={{ fontFamily: font.medium, fontSize: 15, color: T.textSecondary }}>{desc.label}</Text>
          </View>
        </View>
      )}

      {/* Filter Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
        <Chip title={t('hourly.temp')} on={mode === 'temp'} onPress={() => setMode('temp')} />
        <Chip title="Precipitation" on={mode === 'rain'} onPress={() => setMode('rain')} />
        <Chip title={t('hourly.wind')} on={mode === 'wind'} onPress={() => setMode('wind')} />
        <Chip title="UV Index" on={mode === 'uv'} onPress={() => setMode('uv')} />
      </ScrollView>

      {/* Chart */}
      {!f || v.length < 2 ? (
        <Body>…</Body>
      ) : (
        <Card style={{ paddingVertical: 16, paddingHorizontal: 12 }}>
          {mode === 'rain' ? (
            <BarChart values={v} labels={labels} unit=" mm" height={200} color={T.accent} labelEvery={4} />
          ) : (
            <LineChart
              values={v}
              labels={labels}
              unit={mode === 'temp' ? '°' : ''}
              height={200}
              color={T.accent}
              labelEvery={4}
            />
          )}
        </Card>
      )}

      {/* Daily Forecast */}
      {visibleDays.length > 0 && (
        <View style={{ gap: 10, marginTop: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 }}>
            <Text style={{ fontFamily: font.semibold, fontSize: 17, color: T.text }}>Daily Forecast</Text>
            {f && f.daily.length > 4 && (
              <Text
                onPress={() => setShowAllDays((s) => !s)}
                accessibilityRole="button"
                style={{ fontFamily: font.semibold, fontSize: 13, color: T.link }}
              >
                {showAllDays ? 'Show less' : 'See all'}
              </Text>
            )}
          </View>
          <Card style={{ paddingVertical: 8, gap: 0 }}>
            {visibleDays.map((d, idx) => {
              const dDesc = describeCode(d.code);
              const dayLabel = d.date === todayIso ? 'Today' : formatShortDate(d.date);
              return (
                <View
                  key={d.date}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: 48,
                    borderTopWidth: idx === 0 ? 0 : 1,
                    borderTopColor: T.border,
                  }}
                >
                  <Text style={{ width: 92, fontFamily: idx === 0 ? font.semibold : font.medium, fontSize: 14, color: T.text }}>
                    {dayLabel}
                  </Text>
                  <WeatherGlyph glyph={dDesc.glyph} size={24} />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.regular, fontSize: 13, color: T.textSecondary }}>
                    {dDesc.label}
                  </Text>
                  <Text style={{ fontFamily: font.semibold, fontSize: 15, color: T.text }}>{fmt.temp(d.max)}</Text>
                  <Text style={{ width: 34, textAlign: 'right', fontFamily: font.regular, fontSize: 14, color: T.muted }}>
                    {fmt.temp(d.min)}
                  </Text>
                </View>
              );
            })}
          </Card>
        </View>
      )}
    </Screen>
  );
}
