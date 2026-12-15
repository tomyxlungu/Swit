import Feather from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { PlanCard, PlanComparison } from '@/components/plans';
import { Screen, SettingsScreenHeader } from '@/components/workspace';
import {
    FREE_PLAN,
    PLANS,
    formatPlanDate,
    type Plan,
} from '@/constants/workspace';
import { useWorkspace } from '@/context/workspace';

type Billing = 'campaign' | 'monthly';

const CAMPAIGN_PLANS = PLANS.filter(
  (plan) => plan.billing === 'campaign' && plan.id !== 'free',
);
const MONTHLY_PLANS = PLANS.filter(
  (plan) => plan.billing === 'monthly' && plan.launch,
);

function TimelineStep({
  icon,
  eyebrow,
  title,
  detail,
  last = false,
  active = false,
}: {
  icon: 'check' | 'clock' | 'star';
  eyebrow: string;
  title: string;
  detail: string;
  last?: boolean;
  active?: boolean;
}) {
  return (
    <View className="flex-row gap-3">
      <View className="w-8 items-center">
        <View
          className={`h-8 w-8 items-center justify-center rounded-full ${
            active ? 'bg-lime' : 'bg-surface-raised'
          }`}>
          <Feather
            name={icon}
            size={14}
            color={active ? '#101114' : '#a3aab3'}
          />
        </View>
        {last ? null : (
          <View className="my-1 w-px flex-1 bg-outline" />
        )}
      </View>

      <View className={`flex-1 ${last ? '' : 'pb-4'}`}>
        <Text
          className={`font-poppins text-[9px] font-semibold uppercase tracking-[1.3px] ${
            active ? 'text-lime' : 'text-muted'
          }`}>
          {eyebrow}
        </Text>
        <Text className="mt-0.5 font-poppins text-[13px] font-semibold text-mist">
          {title}
        </Text>
        <Text className="mt-0.5 font-pt-serif text-[11.5px] leading-[17px] text-muted">
          {detail}
        </Text>
      </View>
    </View>
  );
}

export default function PlansScreen() {
  const { plan, activePlan, activeVacancyCount, activatePlan } = useWorkspace();
  const [billing, setBilling] = useState<Billing>('campaign');
  const [showAllPlans, setShowAllPlans] = useState(false);

  const visiblePlans =
    billing === 'campaign' ? CAMPAIGN_PLANS : MONTHLY_PLANS;
  const isOverLimit = activeVacancyCount > plan.activeVacancyLimit;
  const usagePercent = isOverLimit
    ? 100
    : plan.activeVacancyLimit === 0
      ? 0
      : Math.min(
          100,
          Math.round((activeVacancyCount / plan.activeVacancyLimit) * 100),
        );

  const renewalLabel =
    plan.billing === 'monthly'
      ? 'Renews'
      : plan.durationDays
        ? 'Campaign ends'
        : 'Renewal';

  const handleSelect = (selected: Plan) => {
    if (selected.id === plan.id) return;

    activatePlan(selected.id);

    Alert.alert(
      `${selected.name} is now active`,
      selected.id === 'free'
        ? 'You can draft and preview a vacancy. Choose a campaign when you are ready to publish it.'
        : selected.billing === 'campaign'
          ? `Your campaign runs for ${selected.period}. Applications stay accessible after it ends, and this preview does not take payment.`
          : 'Your plan renews monthly and your records stay accessible. This preview does not take payment.',
      [{ text: 'Done' }],
    );
  };

  const continueWithCurrentPlan = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/more');
  };

  return (
    <Screen bottomPadding={48}>
      <SettingsScreenHeader
        eyebrow="Workspace"
        title="Plan & billing"
        subtitle="A clear path from your first vacancy to your next hire."
      />

      <View className="mt-5 overflow-hidden rounded-2xl border border-outline bg-black p-4">
        <View className="flex-row items-center justify-between">
          <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.6px] text-muted">
            Your hiring plan
          </Text>
          <View
            className={`rounded-full px-2.5 py-1 ${
              isOverLimit ? 'bg-[#3d321a]' : 'bg-lime'
            }`}>
            <Text
              className={`font-poppins text-[9px] font-semibold uppercase tracking-[1px] ${
                isOverLimit ? 'text-[#f5d9a6]' : 'text-carbon'
              }`}>
              {isOverLimit ? 'Over limit' : 'Active'}
            </Text>
          </View>
        </View>

        <Text className="mt-3 font-poppins text-[24px] font-bold leading-[30px] tracking-[-0.5px] text-mist">
          How your plan works
        </Text>
        <Text className="mt-1 font-pt-serif text-[12px] leading-[18px] text-muted">
          Simple options for every stage of your hiring.
        </Text>

        <View className="mt-5">
          <TimelineStep
            icon="check"
            eyebrow="Today · current plan"
            title={`${plan.name} is active`}
            detail={plan.tagline}
            active
          />
          <TimelineStep
            icon="clock"
            eyebrow="While you hire"
            title="Everything stays in one workspace"
            detail="Publish roles, review applicants and move candidates through your pipeline."
          />
          <TimelineStep
            icon="star"
            eyebrow={renewalLabel}
            title="Your records stay accessible"
            detail={`Current plan date: ${formatPlanDate(activePlan.expiresAt)}. Applicant history remains available.`}
            last
          />
        </View>

        <View className="mb-4 mt-1">
          <View className="mb-2 flex-row items-center justify-between gap-3">
            <Text className="font-poppins text-[10px] font-medium text-muted">
              Active vacancies
            </Text>
            <Text className="font-poppins text-[10px] font-semibold text-mist">
              {activeVacancyCount} of {plan.activeVacancyLimit}
            </Text>
          </View>
          <View className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <View
              style={{ width: `${usagePercent}%` }}
              className="h-full rounded-full bg-lime"
            />
          </View>
        </View>

        <View className="mt-2 rounded-xl bg-[#26340e] p-3.5">
          <View className="flex-row items-center gap-2">
            <Feather name="heart" size={14} color="#c6f04a" />
            <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1px] text-lime">
              Always free for applicants
            </Text>
          </View>
          <Text className="mt-1.5 font-pt-serif text-[12px] leading-[18px] text-mist/80">
            Candidates can browse roles, apply and upload their CV at no cost.
          </Text>
        </View>

        <View className="mt-4 flex-row items-center gap-2.5">
          <View className="rounded-full bg-[#ffb13b] px-3 py-1.5">
            <Text className="font-poppins text-[9px] font-bold uppercase tracking-[0.5px] text-carbon">
              Preview
            </Text>
          </View>
          <Text className="flex-1 font-pt-serif text-[10.5px] leading-[15px] text-muted">
            Plan selection won’t take payment. Prices are shown in Zambian
            Kwacha.
          </Text>
        </View>

        {isOverLimit ? (
          <Text className="mt-3 font-pt-serif text-[11.5px] leading-[17px] text-[#f5d9a6]">
            You are above this plan&apos;s limit. Existing vacancies stay live —
            close or pause one to add another.
          </Text>
        ) : null}

        <Pressable
          onPress={continueWithCurrentPlan}
          accessibilityRole="button"
          accessibilityLabel={`Continue with ${plan.name} plan`}
          className="mt-4 h-12 items-center justify-center rounded-full bg-[#eef0e7] active:opacity-80">
          <Text className="font-poppins text-[13px] font-semibold text-carbon">
            Continue with {plan.name}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setShowAllPlans((visible) => !visible)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showAllPlans }}
          className="mt-2 h-10 items-center justify-center active:opacity-70">
          <Text className="font-poppins text-[11px] font-medium text-muted">
            {showAllPlans ? 'Hide plan options' : 'View all plans'}
          </Text>
        </Pressable>
      </View>

      {showAllPlans ? (
        <>
          <View className="mt-7 flex-row items-center justify-between">
            <Text className="font-poppins text-[16px] font-semibold text-mist">
              Choose a plan
            </Text>
            <Text className="font-poppins text-[10px] text-muted">ZMW</Text>
          </View>

          <View className="mt-3 flex-row rounded-xl border border-outline bg-surface p-1">
            {(['campaign', 'monthly'] as Billing[]).map((option) => {
              const isActive = billing === option;

              return (
                <Pressable
                  key={option}
                  onPress={() => setBilling(option)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={
                    option === 'campaign' ? 'Pay per vacancy' : 'Monthly plans'
                  }
                  className={`h-11 flex-1 items-center justify-center rounded-[10px] ${
                    isActive ? 'bg-electric' : ''
                  }`}>
                  <Text
                    className={`font-poppins text-[12px] font-semibold ${
                      isActive ? 'text-white' : 'text-muted'
                    }`}>
                    {option === 'campaign' ? 'Pay per vacancy' : 'Monthly'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text className="mt-2 font-pt-serif text-[11.5px] leading-[18px] text-muted">
            {billing === 'campaign'
              ? 'Use the Free plan while testing, or buy one 30-day vacancy pass.'
              : 'Choose the monthly plan that matches your hiring volume and team size.'}
          </Text>

          <View className="mt-4 gap-4">
            {visiblePlans.map((visiblePlan) => (
              <PlanCard
                key={visiblePlan.id}
                plan={visiblePlan}
                isCurrent={visiblePlan.id === plan.id}
                onSelect={() => handleSelect(visiblePlan)}
              />
            ))}

            {billing === 'campaign' ? (
              <PlanCard
                plan={FREE_PLAN}
                isCurrent={plan.id === 'free'}
                onSelect={() => handleSelect(FREE_PLAN)}
              />
            ) : null}
          </View>

          <View className="mt-7">
            <View className="mt-3 rounded-2xl border border-outline bg-surface p-4">
              <PlanComparison />
            </View>
          </View>

          <View className="mt-7">
            <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-muted">
              Billing history
            </Text>

            <View className="mt-3 flex-row items-start gap-3 rounded-2xl border border-outline bg-surface p-4">
              <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-raised">
                <Feather name="credit-card" size={16} color="#eef0f2" />
              </View>
              <View className="flex-1">
                <Text className="font-poppins text-[13px] font-semibold text-mist">
                  No payments yet
                </Text>
                <Text className="mt-0.5 font-pt-serif text-[11.5px] leading-[18px] text-muted">
                  This preview does not take payment. Receipts and payment history
                  will appear here once billing goes live.
                </Text>
              </View>
            </View>
          </View>

          <Text className="mt-4 text-center font-pt-serif text-[10.5px] leading-[16px] text-muted">
            Plan selection is a preview and does not take payment.
          </Text>
        </>
      ) : null}
    </Screen>
  );
}
