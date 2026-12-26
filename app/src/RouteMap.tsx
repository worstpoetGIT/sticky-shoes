import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMapStyle } from './mapStyle';
import { Text } from './Text';
import { color } from './theme';
import { Touch } from './ui';

const IRELAND: [number, number, number, number] = [-10.5, 51.4, -5.4, 55.4];

type Point = [number, number];
const lines = (all: Point[][]): GeoJSON.Feature => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'MultiLineString', coordinates: all.filter((line) => line.length > 1) },
});

/** All points are [longitude, latitude], as maps have it */
export function RouteMap({ planned, done = [], here, follow = false, height }: {
  planned: Point[];
  done?: Point[][];
  here?: Point;
  /** Keeps the phone in the middle, until the map is moved by hand */
  follow?: boolean;
  height: number;
}) {
  const style = useMapStyle(planned.length ? planned : here ? [here] : []);
  const camera = useRef<CameraRef>(null);
  const [ready, setReady] = useState(false);
  const [free, setFree] = useState(false);
  const plan = useMemo(() => lines([planned]), [planned]);
  const way = useMemo(() => lines(done), [done]);
  const all = useMemo(() => {
    if (planned.length < 2) return null;
    const [across, up] = [planned.map((point) => point[0]), planned.map((point) => point[1])];
    return [Math.min(...across), Math.min(...up), Math.max(...across), Math.max(...up)] as [number, number, number, number];
  }, [planned]);

  const whole = () => all && camera.current?.fitBounds(all, { padding: { top: 40, right: 40, bottom: 40, left: 40 }, duration: 700 });
  useEffect(() => {
    if (ready && !follow) whole();
  }, [ready, all, follow]);
  useEffect(() => {
    if (ready && follow && here && !free) camera.current?.easeTo({ center: here, zoom: 15.5, duration: 900 });
  }, [ready, follow, here, free]);

  if (!style) return <View style={[styles.frame, { height }]} />;
  const [start, finish] = [planned[0], planned[planned.length - 1]];
  return (
    <View style={[styles.frame, { height }]}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={style}
        logo={false}
        attribution
        attributionPosition={{ bottom: 6, left: 6 }}
        compass={false}
        touchPitch={false}
        onDidFinishLoadingMap={() => setReady(true)}
        onRegionWillChange={({ nativeEvent }) => nativeEvent.userInteraction && setFree(true)}
      >
        <Camera ref={camera} initialViewState={here ? { center: here, zoom: 14 } : { bounds: all ?? IRELAND }} />
        <GeoJSONSource id="plan" data={plan}>
          <Layer id="plan" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': color.blue, 'line-width': 6, 'line-opacity': 0.75 }} />
        </GeoJSONSource>
        <GeoJSONSource id="way" data={way}>
          <Layer id="way" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#ffffff', 'line-width': 3.5 }} />
        </GeoJSONSource>
        {start && <Marker lngLat={start}><View style={[styles.end, { backgroundColor: color.green }]} /></Marker>}
        {finish && <Marker lngLat={finish}><View style={[styles.end, { backgroundColor: color.orange }]} /></Marker>}
        {here && <Marker lngLat={here}><View style={styles.halo}><View style={styles.here} /></View></Marker>}
      </Map>
      {free && (
        <Touch
          name={follow ? 'Back to where I am' : 'Show the whole route'}
          onPress={() => {
            setFree(false);
            if (!follow) whole();
          }}
          style={styles.back}
        >
          <Text style={styles.backText}>{follow ? 'Where I am' : 'Whole route'}</Text>
        </Touch>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 22, overflow: 'hidden', backgroundColor: color.card },
  end: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#000' },
  halo: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(20,135,255,0.28)', alignItems: 'center', justifyContent: 'center' },
  here: { width: 16, height: 16, borderRadius: 8, backgroundColor: color.blue, borderWidth: 2.5, borderColor: '#fff' },
  back: { position: 'absolute', right: 10, bottom: 10, height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', backgroundColor: 'rgba(10,10,11,0.85)' },
  backText: { color: color.blue, fontSize: 14, fontWeight: '600' },
});
