import Feather from '@react-native-vector-icons/feather';
import { useEvent } from 'expo';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import Animated, {
    Easing,
    Extrapolation,
    FadeIn,
    interpolate,
    runOnJS,
    useAnimatedReaction,
    useAnimatedScrollHandler,
    useAnimatedStyle,
    useDerivedValue,
    useSharedValue,
    withTiming,
    type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ApplicantMediaItem } from './applicant-media';

const COLORS = { carbon: '#101114', lime: '#c6f04a' } as const;

// Filmstrip
const THUMB_W = 52;
const THUMB_H = 64;
const THUMB_GAP = 14;
const SLOT = THUMB_W + THUMB_GAP;
const STRIP_HEIGHT = 84;

type ApplicantMediaViewerProps = {
  items: ApplicantMediaItem[];
  initialIndex?: number;
  onClose: () => void;
  /** Optional. When provided, a trash icon replaces the counter on the right. */
  onDelete?: (item: ApplicantMediaItem) => void;
};

function clampIndex(value: number, length: number) {
  if (length <= 0) return 0;
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.trunc(value), 0), length - 1);
}

export function ApplicantMediaViewer({
  items,
  initialIndex = 0,
  onClose,
  onDelete,
}: ApplicantMediaViewerProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const initial = clampIndex(initialIndex, items.length);

  const [index, setIndex] = useState(initial);
  const [mediaHeight, setMediaHeight] = useState(0);
  const [dragging, setDragging] = useState(false);

  const safeIndex = clampIndex(index, items.length);
  const listRef = useRef<FlatList<ApplicantMediaItem>>(null);
  const indexRef = useRef(safeIndex);

  // Pager scroll offset drives every animation (cards, filmstrip, index).
  const scrollX = useSharedValue(initial * width);
  const position = useDerivedValue(() => scrollX.value / Math.max(width, 1));

  // Entrance
  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = withTiming(1, {
      duration: 460,
      easing: Easing.out(Easing.cubic),
    });
  }, [enter]);

  const headerAnim = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * -12 }],
  }));
  const stageAnim = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ scale: 0.92 + enter.value * 0.08 }],
  }));
  const footerAnim = useAnimatedStyle(() => {
    const t = interpolate(enter.value, [0.25, 1], [0, 1], Extrapolation.CLAMP);
    return { opacity: t, transform: [{ translateY: (1 - t) * 24 }] };
  });

  useEffect(() => {
    indexRef.current = safeIndex;
  }, [safeIndex]);

  // Keep the selected page aligned when the width changes (rotation, etc.).
  useEffect(() => {
    if (mediaHeight <= 0) return;
    listRef.current?.scrollToOffset({
      offset: indexRef.current * width,
      animated: false,
    });
  }, [width, mediaHeight]);

  // Update the header/date the moment the pager crosses the halfway point.
  useAnimatedReaction(
    () => Math.round(scrollX.value / Math.max(width, 1)),
    (page, prev) => {
      if (page !== prev) runOnJS(setIndex)(page);
    },
  );

  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: () => {
      runOnJS(setDragging)(true);
    },
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
    onEndDrag: () => {
      runOnJS(setDragging)(false);
    },
    onMomentumEnd: () => {
      runOnJS(setDragging)(false);
    },
  });

  // Media gets the full available stage. Images and videos both use `contain`
  // so portraits, landscapes and documents are never unnecessarily cropped.
  const cardWidth = width;
  const cardHeight = mediaHeight;

  const goTo = (nextIndex: number) => {
    const next = clampIndex(nextIndex, items.length);
    listRef.current?.scrollToIndex({ index: next, animated: true });
  };

  const stripStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: width / 2 - SLOT / 2 - position.value * SLOT },
    ],
  }));

  if (items.length === 0) return null;

  const currentItem = items[safeIndex] ?? items[0];
  const caption = currentItem.fileName;

  return (
    <Modal
      visible
      animationType="fade"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <View className="flex-1 bg-carbon" accessibilityViewIsModal>
        <StatusBar style="light" />

        {/* Header */}
        <Animated.View style={[{ paddingTop: insets.top + 8 }, headerAnim]}>
          <View className="h-12 flex-row items-center px-3">
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close media viewer"
              hitSlop={8}
              className="h-11 w-11 items-center justify-center active:opacity-60">
              <Feather name="x" size={22} color="#ffffff" />
            </Pressable>

            <View className="min-w-0 flex-1 items-center px-2">
              <Animated.Text
                key={currentItem.fieldLabel}
                entering={FadeIn.duration(200)}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                className="font-poppins text-[14px] font-medium text-white">
                {currentItem.fieldLabel || 'Application media'}
              </Animated.Text>
            </View>

            {onDelete ? (
              <Pressable
                onPress={() => onDelete(currentItem)}
                accessibilityRole="button"
                accessibilityLabel="Delete this attachment"
                hitSlop={8}
                className="h-11 w-11 items-center justify-center active:opacity-60">
                <Feather name="trash-2" size={20} color="#ffffff" />
              </Pressable>
            ) : (
              <View className="h-11 min-w-11 items-end justify-center px-1">
                <Text className="font-poppins text-[11px] font-medium text-white/55">
                  {safeIndex + 1} of {items.length}
                </Text>
              </View>
            )}
          </View>
        </Animated.View>

        {/* Pager */}
        <Animated.View
          style={[{ flex: 1 }, stageAnim]}
          onLayout={(event) => {
            const next = event.nativeEvent.layout.height;
            if (next > 0 && next !== mediaHeight) setMediaHeight(next);
          }}>
          {mediaHeight > 0 ? (
            <Animated.FlatList
              ref={listRef}
              data={items}
              keyExtractor={(item) => item.id}
              horizontal
              pagingEnabled
              bounces={false}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={onScroll}
              getItemLayout={(_, itemIndex) => ({
                length: width,
                offset: width * itemIndex,
                index: itemIndex,
              })}
              initialScrollIndex={initial}
              initialNumToRender={Math.min(items.length, 2)}
              maxToRenderPerBatch={3}
              windowSize={5}
              removeClippedSubviews={false}
              onScrollToIndexFailed={(info) => {
                listRef.current?.scrollToOffset({
                  offset: info.index * width,
                  animated: true,
                });
              }}
              renderItem={({ item, index: itemIndex }) => (
                <MediaPage
                  item={item}
                  index={itemIndex}
                  active={itemIndex === safeIndex}
                  paused={dragging}
                  scrollX={scrollX}
                  pageWidth={width}
                  pageHeight={mediaHeight}
                  cardWidth={cardWidth}
                  cardHeight={cardHeight}
                />
              )}
            />
          ) : null}

          {items.length > 1 ? (
            <View
              pointerEvents="box-none"
              className="absolute inset-0 justify-center">
              <View className="flex-row items-center justify-between px-3">
                {safeIndex > 0 ? (
                  <Pressable
                    onPress={() => goTo(safeIndex - 1)}
                    accessibilityRole="button"
                    accessibilityLabel="Previous attachment"
                    className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-carbon/70 active:opacity-60">
                    <Feather name="chevron-left" size={22} color="#ffffff" />
                  </Pressable>
                ) : (
                  <View className="h-11 w-11" />
                )}

                {safeIndex < items.length - 1 ? (
                  <Pressable
                    onPress={() => goTo(safeIndex + 1)}
                    accessibilityRole="button"
                    accessibilityLabel="Next attachment"
                    className="h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-carbon/70 active:opacity-60">
                    <Feather name="chevron-right" size={22} color="#ffffff" />
                  </Pressable>
                ) : (
                  <View className="h-11 w-11" />
                )}
              </View>
            </View>
          ) : null}
        </Animated.View>

        {/* Filename + same-question filmstrip */}
        <Animated.View
          style={[
            { paddingTop: 14, paddingBottom: Math.max(insets.bottom, 16) },
            footerAnim,
          ]}>
          <Animated.Text
            key={caption}
            entering={FadeIn.duration(200)}
            numberOfLines={1}
            className="text-center font-poppins text-[13px] text-white">
            {caption}
          </Animated.Text>

          {items.length > 1 ? (
            <View
              style={{
                height: STRIP_HEIGHT,
                marginTop: 22,
                overflow: 'hidden',
              }}>
              <Animated.View
                style={[
                  {
                    width: SLOT * items.length,
                    height: STRIP_HEIGHT,
                    flexDirection: 'row',
                    alignItems: 'center',
                    alignSelf: 'flex-start',
                  },
                  stripStyle,
                ]}>
                {items.map((item, itemIndex) =>
                  Math.abs(itemIndex - safeIndex) <= 6 ? (
                    <FilmstripThumb
                      key={item.id}
                      item={item}
                      index={itemIndex}
                      total={items.length}
                      position={position}
                      onPress={() => goTo(itemIndex)}
                    />
                  ) : (
                    <View
                      key={item.id}
                      style={{ width: SLOT, height: STRIP_HEIGHT }}
                    />
                  ),
                )}
              </Animated.View>
            </View>
          ) : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

function MediaPage({
  item,
  index,
  active,
  paused,
  scrollX,
  pageWidth,
  pageHeight,
  cardWidth,
  cardHeight,
}: {
  item: ApplicantMediaItem;
  index: number;
  active: boolean;
  paused: boolean;
  scrollX: SharedValue<number>;
  pageWidth: number;
  pageHeight: number;
  cardWidth: number;
  cardHeight: number;
}) {
  // Neighbouring cards shrink and fade as they slide away from the center.
  const cardStyle = useAnimatedStyle(() => {
    const d = scrollX.value / Math.max(pageWidth, 1) - index;
    return {
      opacity: interpolate(d, [-1, 0, 1], [0.35, 1, 0.35], Extrapolation.CLAMP),
      transform: [
        { scale: interpolate(d, [-1, 0, 1], [0.86, 1, 0.86], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <View
      style={{
        width: pageWidth,
        height: pageHeight,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Animated.View
        style={[
          {
            width: cardWidth,
            height: cardHeight,
            overflow: 'hidden',
            backgroundColor: COLORS.carbon,
          },
          cardStyle,
        ]}>
        {item.kind === 'video' ? (
          active ? (
            <VideoSlide key={item.id} item={item} paused={paused} />
          ) : (
            <VideoPlaceholder key={item.id} item={item} />
          )
        ) : (
          <ImageSlide key={item.id} item={item} />
        )}
      </Animated.View>
    </View>
  );
}

function FilmstripThumb({
  item,
  index,
  total,
  position,
  onPress,
}: {
  item: ApplicantMediaItem;
  index: number;
  total: number;
  position: SharedValue<number>;
  onPress: () => void;
}) {
  const [failed, setFailed] = useState(false);

  // The selected thumbnail grows; the further away, the smaller and dimmer.
  const style = useAnimatedStyle(() => {
    const d = Math.abs(position.value - index);
    return {
      opacity: interpolate(d, [0, 1, 3], [1, 0.85, 0.35], Extrapolation.CLAMP),
      transform: [
        { scale: interpolate(d, [0, 1], [1.18, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <View style={{ width: SLOT, alignItems: 'center' }}>
      <Animated.View style={[{ width: THUMB_W, height: THUMB_H }, style]}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`View ${item.kind} ${index + 1} of ${total}: ${item.fileName}`}
          style={{
            flex: 1,
            borderRadius: 10,
            overflow: 'hidden',
            backgroundColor: '#1a1a1a',
          }}>
          {item.kind === 'image' ? (
            failed ? (
              <View className="h-full w-full items-center justify-center">
                <Feather name="alert-circle" size={16} color="#ffffff80" />
              </View>
            ) : (
              <Image
                source={{ uri: item.uri }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                cachePolicy="memory-disk"
                onError={() => setFailed(true)}
              />
            )
          ) : (
            <View className="h-full w-full items-center justify-center">
              <View className="h-7 w-7 items-center justify-center rounded-full bg-white/15">
                <Feather name="play" size={12} color="#ffffff" />
              </View>
            </View>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}

function ImageSlide({ item }: { item: ApplicantMediaItem }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  if (failed) {
    return (
      <MediaUnavailable
        item={item}
        onRetry={() => {
          setFailed(false);
          setLoaded(false);
          setRetryKey((key) => key + 1);
        }}
      />
    );
  }

  return (
    <View className="h-full w-full">
      {!loaded ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center">
          <ActivityIndicator size="small" color={COLORS.lime} />
        </View>
      ) : null}

      <Image
        key={`${item.id}-${retryKey}`}
        source={{ uri: item.uri }}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        cachePolicy="memory-disk"
        transition={200}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        accessibilityLabel={`${item.kind} attachment: ${item.fileName}`}
      />
    </View>
  );
}

function VideoPlaceholder({ item }: { item: ApplicantMediaItem }) {
  return (
    <View className="h-full w-full items-center justify-center px-8">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-white/10">
        <Feather name="play" size={26} color="#ffffff" />
      </View>
      <Text
        numberOfLines={2}
        className="mt-4 text-center font-poppins text-[11px] leading-[16px] text-white/50">
        {item.fileName}
      </Text>
    </View>
  );
}

function VideoSlide({
  item,
  paused,
}: {
  item: ApplicantMediaItem;
  paused: boolean;
}) {
  const player = useVideoPlayer(item.uri, (instance) => {
    instance.loop = false;
  });

  const { status, error } = useEvent(player, 'statusChange', {
    status: player.status,
  });
  const { isPlaying } = useEvent(player, 'playingChange', {
    isPlaying: player.playing,
  });

  const [firstFrame, setFirstFrame] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    return () => {
      player.pause();
    };
  }, [player]);

  useEffect(() => {
    if (paused) player.pause();
  }, [paused, player]);

  const handlePlay = () => {
    if (player.duration > 0 && player.currentTime >= player.duration - 0.25) {
      player.replay();
    }
    player.play();
  };

  const retry = async () => {
    setFirstFrame(false);
    setRetryKey((key) => key + 1);
    try {
      await player.replaceAsync(item.uri);
    } catch {
      // The status listener keeps the readable error on screen.
    }
  };

  if (status === 'error') {
    return <MediaUnavailable item={item} detail={error?.message} onRetry={retry} />;
  }

  return (
    <View className="h-full w-full">
      <VideoView
        key={`${item.id}-${retryKey}`}
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls
        surfaceType="textureView"
        onFirstFrameRender={() => setFirstFrame(true)}
      />

      {status === 'loading' && !firstFrame ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center bg-black/30">
          <ActivityIndicator size="small" color={COLORS.lime} />
        </View>
      ) : null}

      {status !== 'loading' && !isPlaying ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-0 items-center justify-center">
          <Pressable
            onPress={handlePlay}
            accessibilityRole="button"
            accessibilityLabel={`Play video ${item.fileName}`}
            className="h-16 w-16 items-center justify-center rounded-full bg-white/90 active:bg-white">
            <View style={{ marginLeft: 3 }}>
              <Feather name="play" size={28} color={COLORS.carbon} />
            </View>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function MediaUnavailable({
  item,
  detail,
  onRetry,
}: {
  item: ApplicantMediaItem;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <View className="h-full w-full items-center justify-center px-8">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-white/10">
        <Feather name="alert-circle" size={24} color={COLORS.lime} />
      </View>

      <Text className="mt-4 text-center font-poppins text-[12px] font-semibold text-white">
        {item.kind === 'video'
          ? 'This video could not be played'
          : 'This image could not be loaded'}
      </Text>

      <Text
        numberOfLines={2}
        className="mt-1 text-center font-pt-serif text-[11px] leading-[17px] text-white/50">
        {item.fileName}
      </Text>

      {detail ? (
        <Text
          numberOfLines={2}
          className="mt-1 text-center font-pt-serif text-[10px] leading-[15px] text-white/35">
          {detail}
        </Text>
      ) : null}

      {onRetry ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Try loading the media again"
          className="mt-4 rounded-full bg-white/10 px-4 py-2 active:bg-white/20">
          <Text className="font-poppins text-[11px] font-semibold text-white">
            Try again
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}