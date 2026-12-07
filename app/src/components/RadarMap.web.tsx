import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { font, T } from '../theme';

type Props = {
  lat: number;
  lon: number;
  placeName?: string;
  hasPlace: boolean;
  tileUrl?: string;
  tileKey?: string;
};

const TILE = 256;
const GRID = [-2, -1, 0, 1, 2];

function latLonToTile(lat: number, lon: number, z: number) {
  const n = 2 ** z;
  const xf = ((lon + 180) / 360) * n;
  const clamped = Math.max(-85, Math.min(85, lat));
  const rad = (clamped * Math.PI) / 180;
  const yf = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  return { xf, yf, n };
}

export function RadarMap({ lat, lon, placeName, hasPlace, tileUrl }: Props) {
  const [zoom, setZoom] = useState(hasPlace ? 6 : 4);
  const centerLat = hasPlace ? lat : 19.07;
  const centerLon = hasPlace ? lon : 72.87;
  const { xf, yf, n } = latLonToTile(centerLat, centerLon, zoom);
  const cx = Math.floor(xf);
  const cy = Math.floor(yf);
  const fx = xf - cx;
  const fy = yf - cy;
  const originLeft = -(2 + fx) * TILE;
  const originTop = -(2 + fy) * TILE;

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: '#12223C' }]}>
      <View style={{ position: 'absolute', left: '50%', top: '50%', width: 5 * TILE, height: 5 * TILE, marginLeft: originLeft, marginTop: originTop }}>
        {GRID.map((dy) =>
          GRID.map((dx) => {
            const ty = cy + dy;
            if (ty < 0 || ty >= n) return null;
            const tx = (((cx + dx) % n) + n) % n;
            const posStyle = { position: 'absolute' as const, left: (dx + 2) * TILE, top: (dy + 2) * TILE, width: TILE, height: TILE };
            const radarSrc = tileUrl
              ? tileUrl.replace('{z}', String(zoom)).replace('{x}', String(tx)).replace('{y}', String(ty))
              : null;
            return (
              <View key={`${zoom}-${dx}-${dy}`} style={posStyle}>
                <Image
                  source={{ uri: `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png` }}
                  style={{ width: TILE, height: TILE }}
                />
                {radarSrc && (
                  <Image
                    source={{ uri: radarSrc }}
                    style={{ position: 'absolute', left: 0, top: 0, width: TILE, height: TILE, opacity: 0.75 }}
                  />
                )}
              </View>
            );
          }),
        )}
      </View>

      {hasPlace && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            marginLeft: -8,
            marginTop: -8,
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: T.primary,
            borderWidth: 3,
            borderColor: '#fff',
          }}
          accessibilityLabel={placeName}
        />
      )}

      <View style={{ position: 'absolute', right: 16, top: '45%', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" onPress={() => setZoom((z) => Math.min(7, z + 1))} style={styles.zoomBtn}>
          <Text style={styles.zoomText}>+</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" onPress={() => setZoom((z) => Math.max(3, z - 1))} style={styles.zoomBtn}>
          <Text style={styles.zoomText}>−</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  zoomBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: T.bar,
    borderWidth: 1,
    borderColor: T.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomText: {
    fontFamily: font.bold,
    fontSize: 20,
    color: T.text,
  },
});
