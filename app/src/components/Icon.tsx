import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Stop } from 'react-native-svg';
import type { Glyph } from '../shared/weather';

const PATHS = {
  today: ['M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5'],
  radar: [],
  alerts: ['M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4'],
  places: ['M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11Z'],
  settings: ['M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1'],
  back: ['m15 5-7 7 7 7'],
  close: ['M6 6l12 12M18 6 6 18'],
  plus: ['M12 5v14M5 12h14'],
  search: ['m20 20-4-4'],
  warn: ['M12 3 2 21h20L12 3Z', 'M12 10v5M12 18v.01'],
  check: ['m5 12 5 5 9-10'],
  play: ['M7 4l13 8-13 8Z'],
  pause: ['M8 5v14M16 5v14'],
  locate: ['M12 2v4M12 18v4M2 12h4M18 12h4'],
  chevron: ['m9 5 7 7-7 7'],
  chevronDown: ['m6 9 6 6 6-6'],
  arrowRight: ['M5 12h14', 'm13 6 6 6-6 6'],
  wind: ['M3 8h11a3 3 0 1 0-3-3', 'M3 12h15a3 3 0 1 1-3 3', 'M3 16h8a2 2 0 1 1-2 2'],
  droplet: ['M12 3s6 6.5 6 10.5a6 6 0 0 1-12 0C6 9.5 12 3 12 3Z'],
  sunset: ['M12 3v3M5.6 7.6l2.1 2.1M18.4 7.6l-2.1 2.1M3 16h18M7 16a5 5 0 0 1 10 0M6 20h12'],
  more: ['M5 12h.01M12 12h.01M19 12h.01'],
  mail: ['M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z', 'm22 7-10 6L2 7'],
  lock: ['M7 11V7a5 5 0 0 1 10 0v4', 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z'],
  eye: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z'],
  eyeOff: ['M9.9 4.2A9.1 9.1 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.2 3.2M6.6 6.6A18.5 18.5 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20'],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, color = '#111827', strokeWidth = 1.8 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {name === 'today' && <Circle cx="12" cy="12" r="4" />}
      {name === 'radar' && (
        <>
          <Circle cx="12" cy="12" r="9" />
          <Circle cx="12" cy="12" r="4" />
        </>
      )}
      {name === 'places' && <Circle cx="12" cy="10" r="2" />}
      {name === 'search' && <Circle cx="11" cy="11" r="7" />}
      {name === 'settings' && <Circle cx="12" cy="12" r="3" />}
      {name === 'locate' && <Circle cx="12" cy="12" r="3" />}
      {name === 'eye' && <Circle cx="12" cy="12" r="3" />}
      {PATHS[name].map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  );
}

/** Volumetric sun & cloud weather glyph matching the airy Dribbble palette. */
export function WeatherGlyph({ glyph, size = 40 }: { glyph: Glyph; size?: number }) {
  const cloud = 'M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 8.5a4.75 4.75 0 0 1 .5 9.5Z';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Defs>
        <SvgGrad id="sunG" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FBBF24" />
          <Stop offset="1" stopColor="#F97316" />
        </SvgGrad>
        <SvgGrad id="cloudG" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#93C5FD" />
          <Stop offset="1" stopColor="#60A5FA" />
        </SvgGrad>
      </Defs>
      {(glyph === 'sun' || glyph === 'partly') && <Circle cx={glyph === 'sun' ? 12 : 8.8} cy={glyph === 'sun' ? 12 : 8.5} r={glyph === 'sun' ? 5.2 : 4.2} fill="url(#sunG)" />}
      {glyph === 'moon' && <Path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" fill="#60A5FA" />}
      {(['partly', 'cloud', 'fog', 'drizzle', 'rain', 'snow', 'storm'] as Glyph[]).includes(glyph) && (
        <Path d={cloud} fill={glyph === 'storm' ? '#64748B' : 'url(#cloudG)'} />
      )}
      {glyph === 'fog' && <Path d="M5 21h14M8 23h8" stroke="#93C5FD" strokeWidth={1.6} strokeLinecap="round" />}
      {(glyph === 'drizzle' || glyph === 'rain') && <Path d="M9 20l-1 2M13 20l-1 2M17 20l-1 2" stroke="#2563EB" strokeWidth={1.8} strokeLinecap="round" />}
      {glyph === 'snow' && <Path d="M9 21h.01M13 22h.01M17 21h.01" stroke="#60A5FA" strokeWidth={2.4} strokeLinecap="round" />}
      {glyph === 'storm' && <Path d="M13 15l-3 4h3l-1 3 4-5h-3l1-2Z" fill="#F59E0B" />}
    </Svg>
  );
}

/** Atmospheric coral-sun and layered 3D-style clouds for Onboarding and Today hero. */
export function AtmosphericSky({ width = 340, height = 220, showPlane = true }: { width?: number; height?: number; showPlane?: boolean }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 360 240" fill="none">
      <Defs>
        <SvgGrad id="coralSun" x1="0.2" y1="0.1" x2="0.85" y2="0.9">
          <Stop offset="0" stopColor="#FF8272" />
          <Stop offset="0.5" stopColor="#FF5140" />
          <Stop offset="1" stopColor="#D92626" />
        </SvgGrad>
        <SvgGrad id="cloudMain" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.65" stopColor="#EEF5FD" />
          <Stop offset="1" stopColor="#CBE0F7" />
        </SvgGrad>
        <SvgGrad id="cloudBack" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E6F0FB" stopOpacity="0.9" />
          <Stop offset="1" stopColor="#B8D4F4" stopOpacity="0.7" />
        </SvgGrad>
      </Defs>
      {/* Subtle orbital arc */}
      <Path d="M12 152C94 72 252 46 352 108" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" strokeDasharray="4 5" />
      <Path d="M140 24C212 34 270 84 282 146" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      {/* Tiny airplane silhouette on arc */}
      {showPlane && (
        <Path
          d="M52 109l11-4-3 5 3 2-5 1-2 4-1-4-4-1 1-3Z"
          fill="rgba(255,255,255,0.65)"
        />
      )}
      {/* Soft coral sun glow */}
      <Circle cx="196" cy="104" r="68" fill="rgba(255, 92, 74, 0.14)" />
      <Circle cx="196" cy="104" r="56" fill="rgba(255, 92, 74, 0.24)" />
      <Circle cx="196" cy="104" r="46" fill="url(#coralSun)" />
      {/* Back fluffy cloud layer */}
      <Path
        d="M58 188a30 30 0 0 1 8-59 44 44 0 0 1 84-12 36 36 0 0 1 44 35c0 20-16 36-36 36H58Z"
        fill="url(#cloudBack)"
      />
      {/* Front volumetric cloud layer */}
      <Path
        d="M104 206a28 28 0 0 1 6-55 42 42 0 0 1 80-10 34 34 0 0 1 62 18c17 2 30 16 30 33 0 18.8-15.2 34-34 34H104Z"
        fill="url(#cloudMain)"
      />
      {/* Lower soft cloud mist */}
      <Path
        d="M168 220a24 24 0 0 1 20-34 32 32 0 0 1 58-6 26 26 0 0 1 44 20c0 11-9 20-20 20H168Z"
        fill="rgba(255,255,255,0.72)"
      />
    </Svg>
  );
}
