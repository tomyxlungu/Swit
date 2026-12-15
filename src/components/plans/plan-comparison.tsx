import Feather from '@react-native-vector-icons/feather';
import { ScrollView, Text, View } from 'react-native';

import {
    COMPARISON_PLAN_IDS,
    PLAN_COMPARISON,
    planById,
    type ComparisonPlanId,
} from '@/constants/workspace';

const COLUMN_LABELS: Record<ComparisonPlanId, string> = {
  'one-vacancy-pass': 'Pass',
  solo: 'Solo',
  team: 'Team',
  business: 'Business',
};

export function PlanComparison() {
  return (
    <View>
      <View className="mb-4 flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="font-poppins text-[15px] font-semibold text-mist">
            Compare plans
          </Text>
          <Text className="mt-1 font-pt-serif text-[11px] leading-[16px] text-muted">
            See what’s included at each hiring level.
          </Text>
        </View>
        <View className="rounded-full bg-surface-raised px-2.5 py-1">
          <Text className="font-poppins text-[9px] font-semibold text-muted">
            {PLAN_COMPARISON.length} features
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingRight: 4 }}>
        <View className="min-w-[412px]">
          <View className="mb-2 flex-row items-stretch gap-1.5">
            <View className="w-[126px] justify-end pb-2">
              <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1px] text-muted">
              Feature
              </Text>
            </View>

            {COMPARISON_PLAN_IDS.map((id) => {
              const plan = planById(id);

              return (
                <View
                  key={id}
                  className={`w-[68px] items-center justify-center rounded-xl px-1.5 py-2 ${
                    plan.highlight ? 'bg-electric/15' : 'bg-surface-raised'
                  }`}>
                  <Text
                    numberOfLines={1}
                    className={`font-poppins text-[10px] font-semibold ${
                      plan.highlight ? 'text-[#b8c5ff]' : 'text-mist'
                    }`}>
                    {COLUMN_LABELS[id]}
                  </Text>
                  <Text className="mt-0.5 font-poppins text-[8px] text-muted">
                    {plan.price === 0
                      ? 'Free'
                      : `K${plan.price}/${plan.billing === 'monthly' ? 'mo' : 'pass'}`}
                  </Text>
                  {!plan.launch ? (
                    <Text className="mt-0.5 font-poppins text-[7px] uppercase tracking-[0.5px] text-muted">
                      Later
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>

          {PLAN_COMPARISON.map((row, index) => (
            <View
              key={row.label}
              className={`flex-row items-center gap-1.5 rounded-lg px-1.5 py-3 ${
                index < PLAN_COMPARISON.length - 1
                  ? 'border-b border-outline'
                  : 'bg-surface-raised/50'
              }`}>
              <Text className="w-[126px] pr-2 font-poppins text-[10.5px] font-medium leading-[15px] text-mist">
                {row.label}
              </Text>

              {COMPARISON_PLAN_IDS.map((id) => {
                const value = row.values[id];

                return (
                  <View key={id} className="w-[68px] items-center">
                    {value === true ? (
                      <View className="h-6 w-6 items-center justify-center rounded-full bg-lime/15">
                        <Feather name="check" size={13} color="#c6f04a" />
                      </View>
                    ) : value === false ? (
                      <Text className="font-poppins text-[13px] text-muted/60">
                        —
                      </Text>
                    ) : (
                      <Text className="text-center font-poppins text-[9.5px] font-medium text-mist">
                        {value}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>

      <Text className="mt-3 font-poppins text-[9.5px] text-muted">
        Swipe sideways to compare every plan.
      </Text>
    </View>
  );
}
