import React, { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

/**
 * Subtle entrance animation applied when a screen mounts (tab switches,
 * navigating back from a detail screen, etc.): the content fades in while
 * sliding up a few pixels.
 */
export function ScreenFade({
  children,
  delay = 0,
  distance = 14,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: object;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      {
        translateY: (1 - progress.value) * distance,
      },
    ],
  }));

  return (
    <Animated.View style={[{ flex: 1 }, style, animatedStyle]}>{children}</Animated.View>
  );
}
