import { Text, View } from 'react-native';

export type AccentTone = 'electric' | 'violet' | 'carbon';

const ACCENT_TEXT: Record<AccentTone, string> = {
  electric: 'text-electric',
  violet: 'text-violet',
  carbon: 'text-mist',
};

type Props = {
  title: string;
  emphasis: string;
  lead: string;
  description: string;
  accent?: AccentTone;
};

/**
 * Shared editorial intro block: a bold Poppins line, a serif emphasis line with
 * an accent full stop, then a lead-in sentence followed by body copy.
 */
export function IntroCopy({
  title,
  emphasis,
  lead,
  description,
  accent = 'electric',
}: Props) {
  return (
    <View>
      <Text className="font-poppins text-[38px] font-bold leading-[42px] tracking-[-1px] text-mist">
        {title}
      </Text>

      <Text className="mt-1 font-pt-serif text-[40px] font-bold italic leading-[46px] text-mist">
        {emphasis}
        <Text className={ACCENT_TEXT[accent]}>.</Text>
      </Text>

      <Text className="mt-6 font-pt-serif text-[15px] leading-[24px] text-muted">
        <Text className="font-poppins font-semibold text-mist">{lead} </Text>
        {description}
      </Text>
    </View>
  );
}
