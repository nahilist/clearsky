import { useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGrad, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { T } from '../theme';

const PAD = { l: 36, r: 12, t: 28, b: 24 };

function useWidth() {
  const [w, setW] = useState(300);
  return { w, onLayout: (e: LayoutChangeEvent) => setW(Math.max(120, Math.round(e.nativeEvent.layout.width))) };
}

type Props = { values: number[]; labels: string[]; height?: number; color?: string; unit?: string; labelEvery?: number; floorZero?: boolean };

function scale(values: number[], floorZero?: boolean) {
  const lo = floorZero ? 0 : Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 1) hi = lo + 1;
  return { lo, hi };
}

function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C${cx},${p0.y.toFixed(1)} ${cx},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

/** Smooth area/line chart with crimson accent, gridlines, and active peak tooltip. */
export function LineChart({ values, labels, height = 180, color = T.accent, unit = '', labelEvery = 6 }: Props) {
  const { w, onLayout } = useWidth();
  if (values.length < 2) return null;
  const { lo, hi } = scale(values);
  const iw = w - PAD.l - PAD.r;
  const ih = height - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (i / (values.length - 1)) * iw;
  const y = (v: number) => PAD.t + ih - ((v - lo) / (hi - lo)) * ih;
  const pts = values.map((v, i) => ({ x: x(i), y: y(v) }));
  const lineD = smoothPath(pts);
  const baseY = (PAD.t + ih).toFixed(1);
  const areaD = `${lineD} L${pts[pts.length - 1].x.toFixed(1)},${baseY} L${pts[0].x.toFixed(1)},${baseY} Z`;
  const maxI = values.indexOf(Math.max(...values));
  const peak = pts[maxI];
  const tipLabel = `${Math.round(values[maxI])}${unit}`;
  const tipW = Math.max(36, tipLabel.length * 8 + 14);
  const tipX = Math.max(PAD.l, Math.min(w - PAD.r - tipW, peak.x - tipW / 2));
  const tipY = Math.max(2, peak.y - 30);

  return (
    <View onLayout={onLayout} accessible accessibilityLabel={`Chart from ${Math.round(lo)} to ${Math.round(hi)}${unit}`}>
      <Svg width={w} height={height}>
        <Defs>
          <SvgGrad id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity="0.22" />
            <Stop offset="1" stopColor={color} stopOpacity="0.0" />
          </SvgGrad>
        </Defs>
        {[0, 1 / 3, 2 / 3, 1].map((f) => (
          <Line key={f} x1={PAD.l} x2={w - PAD.r} y1={PAD.t + ih * f} y2={PAD.t + ih * f} stroke={T.grid} strokeWidth={1} />
        ))}
        {[0, 1 / 3, 2 / 3, 1].map((f) => {
          const val = Math.round(hi - (hi - lo) * f);
          return (
            <SvgText key={f} x={PAD.l - 6} y={PAD.t + ih * f + 4} fontSize={10} fill={T.muted} textAnchor="end">
              {val}{unit}
            </SvgText>
          );
        })}
        <Path d={areaD} fill="url(#areaGrad)" />
        <Path d={lineD} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <Line x1={peak.x} x2={peak.x} y1={peak.y} y2={PAD.t + ih} stroke={color} strokeWidth={1.2} strokeDasharray="3 3" opacity={0.65} />
        <Circle cx={peak.x} cy={peak.y} r={5.5} fill="#FFFFFF" stroke={color} strokeWidth={2.5} />
        <Rect x={tipX} y={tipY} width={tipW} height={22} rx={7} fill={color} />
        <SvgText x={tipX + tipW / 2} y={tipY + 14.5} fontSize={11} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">{tipLabel}</SvgText>
        {labels.map((l, i) => (i % labelEvery === 0 ? <SvgText key={i} x={x(i)} y={height - 6} fontSize={10} fill={T.muted} textAnchor="middle">{l}</SvgText> : null))}
      </Svg>
    </View>
  );
}

export function BarChart({ values, labels, height = 160, color = T.accent, unit = '', labelEvery = 6, floorZero = true }: Props) {
  const { w, onLayout } = useWidth();
  if (!values.length) return null;
  const { hi } = scale(values, floorZero);
  const iw = w - PAD.l - PAD.r;
  const ih = height - PAD.t - PAD.b;
  const bw = iw / values.length;
  return (
    <View onLayout={onLayout} accessible accessibilityLabel={`Bar chart, peak ${Math.round(hi * 10) / 10}${unit}`}>
      <Svg width={w} height={height}>
        <Line x1={PAD.l} x2={w - PAD.r} y1={PAD.t + ih} y2={PAD.t + ih} stroke={T.grid} strokeWidth={1} />
        <SvgText x={PAD.l - 6} y={PAD.t + 4} fontSize={10} fill={T.muted} textAnchor="end">{Math.round(hi * 10) / 10}{unit}</SvgText>
        <SvgText x={PAD.l - 6} y={PAD.t + ih + 4} fontSize={10} fill={T.muted} textAnchor="end">0</SvgText>
        {values.map((v, i) => {
          const h = (v / hi) * ih;
          return <Rect key={i} x={PAD.l + i * bw + 1} y={PAD.t + ih - h} width={Math.max(2, bw - 2)} height={Math.max(v > 0 ? 2 : 0, h)} rx={3} fill={color} />;
        })}
        {labels.map((l, i) => (i % labelEvery === 0 ? <SvgText key={i} x={PAD.l + i * bw + bw / 2} y={height - 6} fontSize={10} fill={T.muted} textAnchor="middle">{l}</SvgText> : null))}
      </Svg>
    </View>
  );
}
