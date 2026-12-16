import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassFab } from '@/components/GlassFab';
import { colors, contentLayout, spacing } from '@/constants/theme';

const BAR_HEIGHT = 64;
const FLOATER_SIZE = 52;
const FLOATER_LIFT = 24;

function TabButton({
  label,
  focused,
  icon,
  onPress,
  onLongPress,
  accessibilityLabel,
}: {
  label: string;
  focused: boolean;
  icon: React.ReactNode;
  onPress: () => void;
  onLongPress: () => void;
  accessibilityLabel?: string;
}) {
  const progress = useSharedValue(focused ? 1 : 0);
  const press = useSharedValue(1);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, { duration: 240 });
  }, [focused, progress]);

  const iconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(progress.value, [0, 1], [1, 0.55], Extrapolation.CLAMP) },
    ],
  }));

  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [colors.textFaint, colors.accent]),
    opacity: interpolate(progress.value, [0, 1], [0.75, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [0, -2], Extrapolation.CLAMP) },
    ],
  }));

  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        press.value = withTiming(0.9, { duration: 90 });
      }}
      onPressOut={() => {
        press.value = withSpring(1, { damping: 12, stiffness: 320 });
      }}
      style={styles.tab}
    >
      <Animated.View style={[styles.iconSlot, pressStyle]}>
        <Animated.View style={iconStyle}>{icon}</Animated.View>
      </Animated.View>
      <Animated.Text numberOfLines={1} style={[styles.label, labelStyle]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

export function GlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const count = state.routes.length;
  const tabWidth = count > 0 ? barWidth / count : 0;
  const indicatorX = useSharedValue(0);

  useEffect(() => {
    if (!barWidth) return;
    const center = state.index * tabWidth + tabWidth / 2;
    indicatorX.value = withSpring(center, { damping: 18, stiffness: 170, mass: 0.7 });
  }, [state.index, tabWidth, barWidth, indicatorX]);

  const floaterStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: indicatorX.value - FLOATER_SIZE / 2 },
      { translateY: -FLOATER_LIFT },
    ],
  }));

  const activeRoute = state.routes[state.index];
  const activeDescriptor = descriptors[activeRoute.key];
  const activeIcon = activeDescriptor?.options?.tabBarIcon?.({
    focused: true,
    color: colors.white,
    size: 24,
  });

  const entryRoute = state.routes.find((route) => route.name === 'new-entry');
  const openNewEntry = () => {
    if (entryRoute) navigation.navigate(entryRoute.name, entryRoute.params);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
    >
      <View style={[styles.barShell, contentLayout]}>
        <View
          style={styles.barMeasure}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        >
          <BlurView
            intensity={Platform.OS === 'web' ? 30 : 45}
            tint="dark"
            style={styles.bar}
          >
            <View style={styles.barTint} />
            <View style={styles.row}>
              {state.routes.map((route, index) => {
                const { options } = descriptors[route.key];
                const label =
                  typeof options.tabBarLabel === 'string'
                    ? options.tabBarLabel
                    : options.title ?? route.name;
                const focused = state.index === index;

                const onPress = () => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    navigation.navigate(route.name, route.params);
                  }
                };

                const onLongPress = () => {
                  navigation.emit({ type: 'tabLongPress', target: route.key });
                };

                return (
                  <TabButton
                    key={route.key}
                    label={label}
                    focused={focused}
                    onPress={onPress}
                    onLongPress={onLongPress}
                    accessibilityLabel={options.tabBarAccessibilityLabel}
                    icon={options.tabBarIcon?.({
                      focused,
                      color: focused ? colors.accent : colors.textFaint,
                      size: 23,
                    })}
                  />
                );
              })}
            </View>
          </BlurView>

          <Animated.View style={[styles.floater, floaterStyle]} pointerEvents="none">
            <LinearGradient
              colors={['#60A5FA', colors.accent, '#7C3AED']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.floaterGradient}
            >
              <View style={styles.floaterRing} />
              {activeIcon}
            </LinearGradient>
          </Animated.View>

          {activeRoute.name === 'index' ? (
            <GlassFab
              style={styles.entryFab}
              accessibilityLabel="Create entry"
              onPress={openNewEntry}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingTop: FLOATER_LIFT + 6,
    backgroundColor: 'transparent',
  },
  barShell: { width: '100%' },
  barMeasure: {
    width: '100%',
    height: BAR_HEIGHT,
    position: 'relative',
  },
  bar: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BAR_HEIGHT / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(148,163,184,0.10)',
    ...Platform.select({
      web: { boxShadow: '0 16px 40px rgba(2,6,23,0.55)' } as object,
      default: {
        shadowColor: '#020617',
        shadowOpacity: 0.55,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 12 },
        elevation: 18,
      },
    }),
  },
  barTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(19,28,46,0.34)',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    gap: 3,
  },
  iconSlot: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  floater: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: FLOATER_SIZE,
    height: FLOATER_SIZE,
  },
  floaterGradient: {
    width: FLOATER_SIZE,
    height: FLOATER_SIZE,
    borderRadius: FLOATER_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    ...Platform.select({
      web: { boxShadow: '0 8px 20px rgba(59,130,246,0.55)' } as object,
      default: {
        shadowColor: colors.accent,
        shadowOpacity: 0.65,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 14,
      },
    }),
  },
  floaterRing: {
    position: 'absolute',
    top: 4,
    left: 6,
    right: 6,
    height: '42%',
    borderRadius: FLOATER_SIZE / 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
});
