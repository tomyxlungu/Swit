import { Text, View } from 'react-native';

import { initials } from '@/constants/workspace';

const TONES = [
  { background: '#dfe6ff', foreground: '#2547e8' },
  { background: '#ece2ff', foreground: '#5f31c4' },
  { background: '#e6f6c8', foreground: '#3f5200' },
  { background: '#ffe6d5', foreground: '#9a4a12' },
  { background: '#d9f2ef', foreground: '#0f5f57' },
];

function toneFor(name: string) {
  let hash = 0;

  for (let index = 0; index < name.length; index += 1) {
    hash = (hash + name.charCodeAt(index)) % TONES.length;
  }

  return TONES[hash];
}

type Props = {
  name: string;
  size?: number;
};

export function Avatar({ name, size = 46 }: Props) {
  const tone = toneFor(name);

  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: tone.background,
      }}
      className="items-center justify-center">
      <Text
        style={{
          color: tone.foreground,
          fontSize: Math.round(size * 0.34),
        }}
        className="font-poppins font-semibold">
        {initials(name)}
      </Text>
    </View>
  );
}
