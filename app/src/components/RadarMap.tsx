import { StyleSheet } from 'react-native';
import MapView, { Marker, UrlTile } from 'react-native-maps';
import { isIOS } from '../theme';

type Props = {
  lat: number;
  lon: number;
  placeName?: string;
  hasPlace: boolean;
  tileUrl?: string;
  tileKey?: string;
};

export function RadarMap({ lat, lon, placeName, hasPlace, tileUrl, tileKey }: Props) {
  const region = hasPlace
    ? { latitude: lat, longitude: lon, latitudeDelta: 3, longitudeDelta: 3 }
    : { latitude: 19.07, longitude: 72.87, latitudeDelta: 20, longitudeDelta: 20 };

  return (
    <MapView
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      userInterfaceStyle={isIOS ? 'dark' : 'light'}
      rotateEnabled={false}
      pitchEnabled={false}
      maxZoomLevel={7}
      toolbarEnabled={false}
    >
      {tileUrl && tileKey && <UrlTile key={tileKey} urlTemplate={tileUrl} maximumZ={7} opacity={0.75} zIndex={2} tileSize={256} />}
      {hasPlace && <Marker coordinate={{ latitude: lat, longitude: lon }} title={placeName} />}
    </MapView>
  );
}
