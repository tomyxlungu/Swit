import type { PropsWithChildren } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = PropsWithChildren<{
  scroll?: boolean;
  bottomPadding?: number;
}>;

/**
 * Shared page shell for the tab screens. Keeps content centered on wider
 * screens and leaves room for the floating tab bar at the bottom.
 */
export function Screen({ children, scroll = true, bottomPadding = 128 }: Props) {
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      {scroll ? (
        <ScrollView
          className="flex-1 bg-carbon"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: bottomPadding,
          }}>
          <View className="w-full max-w-[460px] self-center">{children}</View>
        </ScrollView>
      ) : (
        <View className="flex-1 bg-carbon px-5 pt-3">
          <View className="w-full max-w-[460px] flex-1 self-center">
            {children}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
