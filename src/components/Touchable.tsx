import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { MOTION_MS } from './theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface Props extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Voile l'élément inactif ; à couper quand il reste une information, comme une couverture absente. */
  dimmed?: boolean;
}

/** Zone d'appui commune : léger retrait au toucher, couleurs animées, voile quand elle est inactive. */
export function Touchable({ style, dimmed = true, ...props }: Props) {
  const [pressed, setPressed] = useState(false);
  return (
    <AnimatedPressable
      {...props}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        style,
        {
          opacity: props.disabled && dimmed ? 0.45 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
          transitionProperty: ['opacity', 'transform', 'backgroundColor', 'borderColor'],
          transitionDuration: MOTION_MS,
        },
      ]}
    />
  );
}
