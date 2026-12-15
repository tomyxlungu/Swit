import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Pressable,
    Text,
    View,
} from 'react-native';

import { Screen, SettingsScreenHeader } from '@/components/workspace';
import { useWorkspace } from '@/context/workspace';
import type { InAppNotification, InAppNotificationType } from '@/db';

const NOTIFICATION_ICONS: Record<InAppNotificationType, FeatherIconName> = {
  new_application: 'user-plus',
  vacancy_closing_soon: 'clock',
  vacancy_closed: 'check-circle',
  team_member_joined: 'users',
  account_alert: 'alert-triangle',
};

function relativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return 'Recently';

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function NotificationRow({
  notification,
  onPress,
  loading,
  disabled,
}: {
  notification: InAppNotification;
  onPress: () => void;
  loading: boolean;
  disabled: boolean;
}) {
  const unread = notification.readAt === null;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${notification.title}. ${notification.message}. ${relativeTime(notification.createdAt)}${unread ? '. Unread' : ''}`}
      accessibilityState={{ disabled, busy: loading }}
      className={`flex-row items-start gap-3 px-4 py-3.5 ${
        disabled ? '' : 'active:opacity-70'
      } ${unread ? 'bg-surface-raised' : 'bg-surface'}`}>
      <View
        className={`mt-0.5 h-10 w-10 shrink-0 items-center justify-center rounded-full ${
          unread ? 'bg-electric/15' : 'bg-white/5'
        }`}>
        <Feather
          name={NOTIFICATION_ICONS[notification.type]}
          size={17}
          color={unread ? '#9aabff' : '#a3aab3'}
        />
      </View>

      <View className="min-w-0 flex-1">
        <View className="flex-row items-start gap-2">
          <Text
            numberOfLines={2}
            className={`min-w-0 flex-1 font-poppins text-[12.5px] leading-[18px] ${
              unread ? 'font-semibold text-mist' : 'font-medium text-mist/75'
            }`}>
            {notification.title}
          </Text>
          <Text className="shrink-0 font-poppins text-[9.5px] text-muted">
            {relativeTime(notification.createdAt)}
          </Text>
        </View>
        <Text
          numberOfLines={2}
          className="mt-1 font-pt-serif text-[12px] leading-[18px] text-muted">
          {notification.message}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color="#2547e8" />
      ) : unread ? (
        <View
          accessibilityLabel="Unread"
          className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-electric"
        />
      ) : null}
    </Pressable>
  );
}

export default function NotificationsScreen() {
  const {
    notifications,
    unreadNotificationCount,
    notificationsLoading,
    notificationsError,
    refreshNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    getNotificationDestination,
    refreshWorkspace,
  } = useWorkspace();
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    void refreshNotifications().catch(() => undefined);
  }, [refreshNotifications]);

  const openNotification = async (notification: InAppNotification) => {
    if (openingId) return;

    setOpeningId(notification.id);
    try {
      await markNotificationAsRead(notification.id);

      if (
        !notification.relatedVacancyId &&
        !notification.relatedApplicationId
      ) {
        return;
      }

      const destination = await getNotificationDestination(notification.id);
      if (!destination?.vacancyId) {
        Alert.alert(
          'Vacancy unavailable',
          'This vacancy is no longer available in the workspace.',
        );
        return;
      }

      await refreshWorkspace();
      router.push({
        pathname: '/vacancy/[id]',
        params: {
          id: destination.vacancyId,
          applicationId: destination.applicationId ?? undefined,
        },
      });
    } catch (error) {
      Alert.alert(
        'Could not open notification',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setOpeningId(null);
    }
  };

  const retryNotifications = async () => {
    if (retrying) return;

    setRetrying(true);
    try {
      await refreshNotifications();
    } catch {
      // The workspace exposes the error message beside this retry action.
    } finally {
      setRetrying(false);
    }
  };

  const markAllAsRead = () => {
    void markAllNotificationsAsRead().catch((error: unknown) => {
      Alert.alert(
        'Could not update notifications',
        error instanceof Error ? error.message : 'Please try again.',
      );
    });
  };

  return (
    <Screen>
      <SettingsScreenHeader
        eyebrow="Inbox"
        title="Notifications"
        subtitle="Hiring updates and activity from your workspace."
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/(tabs)/home');
        }}
      />

      <View className="mt-4 flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-2">
          <View
            className={`min-h-6 min-w-6 items-center justify-center rounded-full px-2 ${
              unreadNotificationCount > 0 ? 'bg-electric/15' : 'bg-surface-raised'
            }`}>
            <Text
              className={`font-poppins text-[10px] font-semibold ${
                unreadNotificationCount > 0 ? 'text-[#a9b8ff]' : 'text-muted'
              }`}>
              {unreadNotificationCount > 99
                ? '99+'
                : unreadNotificationCount}
            </Text>
          </View>
          <Text className="font-poppins text-[11px] text-muted">
            {unreadNotificationCount === 1
              ? 'unread notification'
              : 'unread notifications'}
          </Text>
        </View>

        {unreadNotificationCount > 0 ? (
          <Pressable
            onPress={markAllAsRead}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
            className="min-h-10 flex-row items-center gap-1.5 active:opacity-60">
            <Feather name="check" size={14} color="#2547e8" />
            <Text className="font-poppins text-[11px] font-semibold text-[#b8c5ff]">
              Mark all read
            </Text>
          </Pressable>
        ) : null}
      </View>

      {notificationsLoading || retrying ? (
        <View
          accessibilityLiveRegion="polite"
          accessibilityLabel="Loading notifications"
          className="mt-12 items-center">
          <ActivityIndicator color="#2547e8" />
          <Text className="mt-3 font-poppins text-[12px] text-muted">
            Loading notifications…
          </Text>
        </View>
      ) : notificationsError ? (
        <View className="mt-6 items-center rounded-xl border border-outline bg-surface px-5 py-6">
          <Text className="text-center font-poppins text-[13px] font-semibold text-mist">
            Notifications couldn’t load
          </Text>
          <Text className="mt-1 text-center font-pt-serif text-[12px] leading-[18px] text-muted">
            {notificationsError}
          </Text>
          <Pressable
            onPress={() => void retryNotifications()}
            accessibilityRole="button"
            className="mt-3 min-h-10 justify-center px-3 active:opacity-60">
            <Text className="font-poppins text-[11px] font-semibold text-[#b8c5ff]">
              Try again
            </Text>
          </Pressable>
        </View>
      ) : notifications.length === 0 ? (
        <View className="mt-16 items-center px-8">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-surface">
            <Feather name="bell" size={22} color="#a3aab3" />
          </View>
          <Text className="mt-4 font-poppins text-[14px] font-semibold text-mist">
            You’re all caught up
          </Text>
          <Text className="mt-1 text-center font-pt-serif text-[12px] leading-[18px] text-muted">
            New applications and important hiring updates will appear here.
          </Text>
        </View>
      ) : (
        <View className="mt-4 overflow-hidden rounded-xl border border-outline">
          {notifications.map((notification, index) => (
            <View key={notification.id}>
              <NotificationRow
                notification={notification}
                onPress={() => void openNotification(notification)}
                loading={openingId === notification.id}
                disabled={openingId !== null}
              />
              {index < notifications.length - 1 ? (
                <View className="mx-4 h-px bg-outline" />
              ) : null}
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
