import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';
import { computeHorizontalScrollMetrics } from '../utils/horizontalScrollMetrics';

export interface HorizontalScrollViewProps extends Omit<ScrollViewProps, 'horizontal'> {
  containerStyle?: StyleProp<ViewStyle>;
  indicatorPaddingHorizontal?: number;
  compact?: boolean;
  hideIndicator?: boolean;
  indicatorTestID?: string;
}

export type HorizontalScrollViewRef = React.ComponentRef<typeof ScrollView>;

export const HorizontalScrollView = forwardRef<HorizontalScrollViewRef, HorizontalScrollViewProps>(
  function HorizontalScrollView(
    {
      children,
      containerStyle,
      indicatorPaddingHorizontal = 0,
      compact = false,
      hideIndicator = false,
      indicatorTestID,
      testID,
      onLayout,
      onContentSizeChange,
      onScroll,
      scrollEventThrottle = 16,
      showsHorizontalScrollIndicator = false,
      ...rest
    },
    ref
  ) {
    const { colors, isDark } = useTheme();
    const styles = useThemedStyles(createStyles);
    const { width: windowWidth } = useWindowDimensions();
    const internalRef = useRef<HorizontalScrollViewRef | null>(null);

    const [containerWidth, setContainerWidth] = useState(0);
    const [contentWidth, setContentWidth] = useState(0);
    const [scrollX, setScrollX] = useState(0);

    useImperativeHandle(ref, () => internalRef.current as HorizontalScrollViewRef, []);

    const metrics = useMemo(
      () => computeHorizontalScrollMetrics(containerWidth, contentWidth, scrollX),
      [containerWidth, contentWidth, scrollX]
    );

    const handleLayout = useCallback(
      (event: LayoutChangeEvent) => {
        const nextWidth = event?.nativeEvent?.layout?.width ?? 0;
        if (nextWidth >= 0) {
          setContainerWidth((prev) => (Math.abs(prev - nextWidth) > 0.5 ? nextWidth : prev));
        }
        onLayout?.(event);
      },
      [onLayout]
    );

    const handleContentSizeChange = useCallback(
      (w: number, h: number) => {
        if (typeof w === 'number' && w >= 0) {
          setContentWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
        }
        onContentSizeChange?.(w, h);
      },
      [onContentSizeChange]
    );

    const handleScroll = useCallback(
      (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const ne = event?.nativeEvent;
        if (ne) {
          const nextX = ne.contentOffset?.x ?? 0;
          setScrollX((prev) => (Math.abs(prev - nextX) > 0.5 ? nextX : prev));
          const lw = ne.layoutMeasurement?.width;
          if (typeof lw === 'number' && lw > 0) {
            setContainerWidth((prev) => (Math.abs(prev - lw) > 0.5 ? lw : prev));
          }
          const cw = ne.contentSize?.width;
          if (typeof cw === 'number' && cw > 0) {
            setContentWidth((prev) => (Math.abs(prev - cw) > 0.5 ? cw : prev));
          }
        }
        onScroll?.(event);
      },
      [onScroll]
    );

    // Sincronização imediata em redimensionamento de janela Web/Desktop PWA (isolada do Hermes Android)
    useEffect(() => {
      if (Platform.OS !== 'web' || typeof window === 'undefined') {
        return;
      }
      const syncNode = () => {
        const node = (internalRef.current as unknown as { getScrollableNode?: () => HTMLElement | null })?.getScrollableNode?.();
        if (!node) return;
        const clientW = node.clientWidth ?? 0;
        const scrollW = node.scrollWidth ?? 0;
        const left = node.scrollLeft ?? 0;
        if (clientW > 0 && scrollW > 0) {
          setContainerWidth((prev) => (Math.abs(prev - clientW) > 0.5 ? clientW : prev));
          setContentWidth((prev) => (Math.abs(prev - scrollW) > 0.5 ? scrollW : prev));
          setScrollX((prev) => (Math.abs(prev - left) > 0.5 ? left : prev));
        }
      };

      if (typeof window.requestAnimationFrame === 'function') {
        const rafId = window.requestAnimationFrame(syncNode);
        return () => {
          if (typeof window.cancelAnimationFrame === 'function') {
            window.cancelAnimationFrame(rafId);
          }
        };
      }
      const timerId = setTimeout(syncNode, 0);
      return () => clearTimeout(timerId);
    }, [windowWidth, children]);

    const handleScrollStep = useCallback(
      (direction: 'left' | 'right') => {
        const step = Math.max(120, Math.round(containerWidth * 0.65));
        const targetX =
          direction === 'left'
            ? Math.max(0, scrollX - step)
            : Math.min(metrics.maxScrollX, scrollX + step);
        internalRef.current?.scrollTo?.({ x: targetX, animated: true });
        setScrollX(targetX);
      },
      [containerWidth, metrics.maxScrollX, scrollX]
    );

    const resolvedIndicatorTestID =
      indicatorTestID ?? (testID ? `${testID}-scroll-indicator` : undefined);
    const trackBg = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
    const iconSize = compact ? 10 : 12;

    return (
      <View style={[styles.wrapper, containerStyle]}>
        <ScrollView
          {...rest}
          ref={internalRef}
          testID={testID}
          horizontal
          showsHorizontalScrollIndicator={showsHorizontalScrollIndicator}
          scrollEventThrottle={scrollEventThrottle}
          onLayout={handleLayout}
          onContentSizeChange={handleContentSizeChange}
          onScroll={handleScroll}
        >
          {children}
        </ScrollView>

        {!hideIndicator && metrics.canScroll && (
          <View
            testID={resolvedIndicatorTestID}
            style={[
              styles.indicatorRow,
              {
                marginTop: compact ? 2 : 3,
                paddingHorizontal: indicatorPaddingHorizontal,
              },
            ]}
          >
            <TouchableOpacity
              hitSlop={6}
              disabled={!metrics.canScrollLeft}
              onPress={() => handleScrollStep('left')}
              accessibilityLabel="Rolar para a esquerda"
              accessibilityRole="button"
              style={[
                styles.arrowBtn,
                { opacity: metrics.canScrollLeft ? 0.95 : 0.25 },
              ]}
            >
              <Ionicons
                name="chevron-back"
                size={iconSize}
                color={metrics.canScrollLeft ? colors.primary : colors.textMuted}
              />
            </TouchableOpacity>

            <View style={[styles.track, { height: compact ? 3 : 4, backgroundColor: trackBg }]}>
              <View
                style={[
                  styles.thumb,
                  {
                    backgroundColor: colors.primary,
                    width: `${metrics.thumbWidthPercent}%`,
                    left: `${metrics.thumbLeftPercent}%`,
                  },
                ]}
              />
            </View>

            <TouchableOpacity
              hitSlop={6}
              disabled={!metrics.canScrollRight}
              onPress={() => handleScrollStep('right')}
              accessibilityLabel="Rolar para a direita"
              accessibilityRole="button"
              style={[
                styles.arrowBtn,
                { opacity: metrics.canScrollRight ? 0.95 : 0.25 },
              ]}
            >
              <Ionicons
                name="chevron-forward"
                size={iconSize}
                color={metrics.canScrollRight ? colors.primary : colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }
);

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    wrapper: {
      minWidth: 0,
    },
    indicatorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    arrowBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: 1,
    },
    track: {
      flex: 1,
      borderRadius: 999,
      overflow: 'hidden',
      position: 'relative',
    },
    thumb: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      borderRadius: 999,
    },
  });
