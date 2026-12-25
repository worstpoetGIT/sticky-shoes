// One's own pictures and GIFs of an exercise. They stay on this phone.
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { memo, useMemo } from 'react';
import { Image, StyleSheet, View, type ImageStyle } from 'react-native';
import { picturesIn, type GymPlan } from './gym';
import { Icon } from './icons';
import { color } from './theme';

/** iOS moves the folder of an app with every update, so only the name of a file is kept */
const folder = () => new Directory(Paths.document, 'gym');

/** Without `size` as wide as there is room. Nothing attached, or it is on another phone: an icon. */
export const Moving = memo(({ name, file, size }: { name: string; file?: string; size?: number }) => {
  const uri = useMemo(() => {
    const found = file ? new File(folder(), file) : null;
    return found?.exists ? found.uri : null;
  }, [file]);
  const shape: ImageStyle = size ? { width: size, height: size } : { width: '100%', aspectRatio: 1 };
  if (uri) return <Image source={{ uri }} style={[styles.picture, shape]} resizeMode="cover" accessibilityLabel={name} />;
  return <View style={[styles.none, size ? { width: size, height: size } : styles.low]}><Icon shape="lift" tint={color.violet} size={size ? size * 0.5 : 34} /></View>;
});

/** From Photos: iOS shows its own page for it, and our app only gets those that are chosen */
export async function pickPictures(): Promise<string[]> {
  const { assets } = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 1 });
  const place = folder();
  if (!place.exists) place.create();
  const names: string[] = [];
  for (const [at, { uri }] of (assets ?? []).entries()) {
    const from = new File(uri);
    const name = `${Date.now()}-${at}${from.extension || '.jpg'}`;
    await from.copy(new File(place, name));
    names.push(name);
  }
  return names;
}

/** Those that no plan uses any more */
export function dropPictures(plan: GymPlan) {
  const place = folder();
  if (!place.exists) return;
  const used = picturesIn(plan);
  for (const file of place.list()) if (file instanceof File && !used.has(file.name)) file.delete();
}

const styles = StyleSheet.create({
  picture: { borderRadius: 14 },
  none: { alignItems: 'center', justifyContent: 'center' },
  low: { height: 48, alignItems: 'flex-start' },
});
