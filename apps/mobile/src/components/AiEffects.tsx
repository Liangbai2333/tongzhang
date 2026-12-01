import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { colors } from '@/theme/tokens';
import { useReducedMotion } from './motion';

/**
 * One endless 0→1 ramp on the native driver; holds at 0 when reduced motion is on.
 * A speed change finishes the current lap from where it is, then loops from 0: Animated.loop
 * resets to its own start value, so starting it mid-lap would snap back every lap.
 */
function useLoop(duration: number, reduced: boolean) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) {
      value.stopAnimation();
      value.setValue(0);
      return;
    }
    let cancelled = false;
    let loop: Animated.CompositeAnimation | null = null;
    const lap = (from: number) =>
      Animated.timing(value, {
        toValue: 1,
        duration: duration * (1 - from),
        easing: Easing.linear,
        useNativeDriver: true,
      });
    value.stopAnimation((current) => {
      if (cancelled) return;
      lap(current).start(({ finished }) => {
        if (!finished || cancelled) return;
        value.setValue(0);
        loop = Animated.loop(lap(0));
        loop.start();
      });
    });
    return () => {
      cancelled = true;
      loop?.stop();
      value.stopAnimation();
    };
  }, [duration, reduced, value]);
  return value;
}

const SHIMMER_PERIOD = 1600;

/**
 * Text with a light sweeping across its letters, for "working…" labels. A brighter copy of the
 * text shows through a moving window; the copy moves the other way, so it stays put and only
 * the window travels. Two windows (wide and faint, narrow and strong) soften the edges.
 */
export function ShimmerText({
  children,
  style,
  color = colors.text,
  highlight = '#E06500',
}: {
  children: string;
  style?: StyleProp<TextStyle>;
  color?: string;
  highlight?: string;
}) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const progress = useLoop(SHIMMER_PERIOD, reduced);
  const window = (band: number, opacity: number) => {
    const x = progress.interpolate({ inputRange: [0, 1], outputRange: [-band, width + band] });
    return (
      <Animated.View
        key={band}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: -band / 2,
          width: band,
          overflow: 'hidden',
          opacity,
          transform: [{ translateX: x }],
        }}
      >
        <Animated.Text
          numberOfLines={1}
          style={[
            style,
            {
              color: highlight,
              width,
              position: 'absolute',
              left: band / 2,
              transform: [{ translateX: Animated.multiply(x, -1) }],
            },
          ]}
        >
          {children}
        </Animated.Text>
      </Animated.View>
    );
  };
  return (
    <View importantForAccessibility="no-hide-descendants">
      <Text
        numberOfLines={1}
        style={[style, { color }]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {children}
      </Text>
      {width > 0 && !reduced && [window(96, 0.5), window(44, 1)]}
    </View>
  );
}

const SAMPLES = 24;
const RINGS = [
  { tilt: -0.5, period: 1500, dots: 7 },
  { tilt: 0.55, period: 2100, dots: 7 },
  { tilt: 1.57, period: 2700, dots: 6 },
] as const;

/**
 * Dotted rings on tilted orbits, the "AI is thinking" mark. Each dot follows a precomputed ellipse
 * with near dots larger and darker, all interpolated on the native driver.
 */
export function ThinkingOrb({ size = 34, color = colors.text }: { size?: number; color?: string }) {
  const reduced = useReducedMotion();
  return (
    <View
      accessible={false}
      style={{ width: size, height: size }}
      importantForAccessibility="no-hide-descendants"
    >
      {RINGS.map((ring) => (
        <Ring key={ring.tilt} {...ring} size={size} color={color} reduced={reduced} />
      ))}
    </View>
  );
}

function Ring({
  tilt,
  period,
  dots,
  size,
  color,
  reduced,
}: {
  tilt: number;
  period: number;
  dots: number;
  size: number;
  color: string;
  reduced: boolean;
}) {
  const progress = useLoop(period, reduced);
  const dot = Math.max(2, size / 9);
  const radius = size / 2 - dot;
  const inputRange = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES);
  const track = inputRange.map((t) => {
    const a = t * Math.PI * 2;
    const x = radius * Math.cos(a);
    const y = radius * Math.sin(a) * 0.36;
    return {
      x: x * Math.cos(tilt) - y * Math.sin(tilt),
      y: x * Math.sin(tilt) + y * Math.cos(tilt),
      depth: (Math.sin(a) + 1) / 2,
    };
  });
  return (
    <>
      {Array.from({ length: dots }, (_, i) => {
        const phase = Animated.modulo(Animated.add(progress, i / dots), 1);
        const along = (pick: (p: (typeof track)[number]) => number) =>
          phase.interpolate({ inputRange, outputRange: track.map(pick) });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: size / 2 - dot / 2,
              top: size / 2 - dot / 2,
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              backgroundColor: color,
              opacity: along((p) => 0.45 + 0.55 * p.depth),
              transform: [
                { translateX: along((p) => p.x) },
                { translateY: along((p) => p.y) },
                { scale: along((p) => 0.55 + 0.6 * p.depth) },
              ],
            }}
          />
        );
      })}
    </>
  );
}
