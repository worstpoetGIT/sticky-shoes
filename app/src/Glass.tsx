import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { StyleSheet, View } from 'react-native';

const real = isLiquidGlassAvailable();

/** Liquid Glass that is only there while `on`. Clear: the other kind is frosted. Older iPhones get a plain lighter patch. */
export function Glass({ on, radius }: { on: boolean; radius: number }) {
  const shape = [StyleSheet.absoluteFill, { borderRadius: radius }];
  if (!real) return <View style={[shape, on && { backgroundColor: 'rgba(255,255,255,0.16)' }]} />;
  return (
    <GlassView
      style={shape}
      colorScheme="dark"
      glassEffectStyle={{ style: on ? 'clear' : 'none', animate: true, animationDuration: on ? 0.15 : 0.35 }}
    />
  );
}
