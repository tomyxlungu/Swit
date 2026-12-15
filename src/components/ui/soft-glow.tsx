import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

type Props = {
  size: number;
  color?: string;
  intensity?: number;
  style?: StyleProp<ViewStyle>;
};

// Concentric discs build a soft radial falloff without any gradient dependency.
const LAYERS = 18;

export function SoftGlow({
  size,
  color = '#101114',
  intensity = 0.16,
  style,
}: Props) {
  return (
    <View
      pointerEvents="none"
      style={[styles.container, { width: size, height: size }, style]}>
      {Array.from({ length: LAYERS }, (_, index) => {
        const progress = index / (LAYERS - 1);
        const diameter = size * (1 - progress * 0.92);

        return (
          <View
            key={index}
            style={{
              position: 'absolute',
              left: (size - diameter) / 2,
              top: (size - diameter) / 2,
              width: diameter,
              height: diameter,
              borderRadius: diameter / 2,
              backgroundColor: color,
              opacity: intensity / LAYERS,
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
  },
});
