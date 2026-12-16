import { LinearGradient } from 'expo-linear-gradient';
import { PlusCircle } from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, contentLayout, spacing } from '@/constants/theme';

const SIZE = 52;

export function GlassFab({
  onPress,
  accessibilityLabel = 'Create entry',
}: {
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const press = useSharedValue(1);

  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: press.value }],
  }));

  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      <View pointerEvents="box-none" style={[styles.align, contentLayout]}>
        <Animated.View style={[styles.button, pressStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            onPress={onPress}
            onPressIn={() => {
              press.value = withTiming(0.9, { duration: 90 });
            }}
            onPressOut={() => {
              press.value = withSpring(1, { damping: 12, stiffness: 320 });
            }}
            style={styles.pressable}
          >
            <LinearGradient
              colors={['#60A5FA', colors.accent, '#7C3AED']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.gradient}
            >
              <View style={styles.ring} />
              <PlusCircle color={colors.white} size={26} strokeWidth={2.2} />
            </LinearGradient>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  align: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
  },
  button: {
    width: SIZE,
    height: SIZE,
  },
  pressable: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
  },
  gradient: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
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
  ring: {
    position: 'absolute',
    top: 4,
    left: 6,
    right: 6,
    height: '42%',
    borderRadius: SIZE / 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
});