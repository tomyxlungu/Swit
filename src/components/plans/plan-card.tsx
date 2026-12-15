import Feather from '@react-native-vector-icons/feather';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Plan } from '@/constants/workspace';

type Props = {
  plan: Plan;
  isCurrent: boolean;
  onSelect: () => void;
};

export function PlanCard({ plan, isCurrent, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const featureSummary = plan.features[0] ?? 'Hiring essentials included';
  const cardTone = plan.highlight
    ? 'border-[#354574] bg-[#171c2b]'
    : isCurrent
      ? 'border-[#68717d] bg-[#191a1c]'
      : 'border-outline bg-[#191a1c]';

  return (
    <View className={`overflow-hidden rounded-[20px] border p-4 ${cardTone}`}>
      {plan.highlight ? (
        <View className="mb-3 self-start rounded-full bg-electric/20 px-2.5 py-1">
          <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1px] text-[#b8c5ff]">
            Recommended
          </Text>
        </View>
      ) : null}

      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="font-poppins text-[22px] font-medium leading-[28px] tracking-[-0.4px] text-mist">
            {plan.name}
          </Text>
        </View>

        <View className="items-end">
          <Text className="font-poppins text-[25px] font-medium leading-[30px] tracking-[-0.5px] text-mist">
            {plan.price === 0 ? 'Free' : `K${plan.price}`}
          </Text>
          {plan.period !== 'free' ? (
            <Text className="mt-0.5 font-poppins text-[10px] text-muted">
              / {plan.period}
            </Text>
          ) : null}
        </View>
      </View>

      <Text
        numberOfLines={2}
        className="mt-2 min-h-[36px] font-pt-serif text-[12px] leading-[18px] text-muted">
        {plan.tagline}
      </Text>

      <View className="mt-3 flex-row items-center justify-between gap-3 border-t border-white/10 pt-3">
        <Text
          numberOfLines={1}
          className="flex-1 font-poppins text-[10.5px] font-medium text-muted">
          {featureSummary}
          {plan.features.length > 1 ? ` · +${plan.features.length - 1} more` : ''}
        </Text>

        {isCurrent ? (
          <Pressable
            onPress={() => setExpanded((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={
              expanded ? 'Hide current plan details' : 'Show current plan details'
            }
            className="min-h-9 flex-row items-center gap-1.5 active:opacity-70">
            <Text className="font-poppins text-[11px] font-semibold text-[#8fa7ff]">
              Current
            </Text>
            <Feather
              name={expanded ? 'chevron-up' : 'chevron-right'}
              size={14}
              color="#8fa7ff"
            />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setExpanded((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={`${expanded ? 'Hide' : 'Learn more about'} ${plan.name} plan`}
            className="min-h-9 flex-row items-center gap-1.5 active:opacity-70">
            <Text className="font-poppins text-[11px] font-medium text-mist">
              {expanded ? 'Less' : 'Learn more'}
            </Text>
            <Feather
              name={expanded ? 'chevron-up' : 'chevron-right'}
              size={14}
              color="#eef0f2"
            />
          </Pressable>
        )}
      </View>

      {expanded ? (
        <View className="mt-2 border-t border-white/10 pt-3">
          <View className="gap-2">
            {plan.features.map((feature) => (
              <View key={feature} className="flex-row items-start gap-2">
                <Feather
                  name="check"
                  size={13}
                  color={plan.highlight ? '#b8c5ff' : '#c6f04a'}
                  style={{ marginTop: 2 }}
                />
                <Text className="flex-1 font-pt-serif text-[12px] leading-[18px] text-muted">
                  {feature}
                </Text>
              </View>
            ))}
          </View>

          {isCurrent ? (
            <View className="mt-4 h-10 items-center justify-center rounded-xl bg-white/5">
              <Text className="font-poppins text-[11px] font-semibold text-[#8fa7ff]">
                You’re on this plan
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={onSelect}
              accessibilityRole="button"
              accessibilityLabel={
                plan.id === 'free' ? 'Use Free plan' : `Choose ${plan.name} plan`
              }
              className="mt-4 h-11 flex-row items-center justify-center gap-2 rounded-xl bg-electric active:opacity-90">
              <Text className="font-poppins text-[12px] font-semibold text-white">
                {plan.id === 'free' ? 'Use Free plan' : `Choose ${plan.name}`}
              </Text>
              <Feather name="arrow-right" size={14} color="#ffffff" />
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}
