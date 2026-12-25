import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { fonts, themes } from './theme';

/** Morceaux du logo, chacun dans le cadre du logo entier, et le côté d'où il arrive. */
const PIECES = [
  { source: require('@/assets/images/intro/side-1.png'), x: 90, y: -150, turn: 50 },
  { source: require('@/assets/images/intro/side-2.png'), x: 180, y: 0, turn: -40 },
  { source: require('@/assets/images/intro/side-3.png'), x: 90, y: 150, turn: 50 },
  { source: require('@/assets/images/intro/side-4.png'), x: -90, y: 150, turn: -50 },
  { source: require('@/assets/images/intro/side-5.png'), x: -180, y: 0, turn: 40 },
  { source: require('@/assets/images/intro/side-6.png'), x: -90, y: -150, turn: -50 },
];
const PAGES = [
  { source: require('@/assets/images/intro/page-left.png'), x: -70 },
  { source: require('@/assets/images/intro/page-right.png'), x: 70 },
];
/** Durées en millisecondes ; 3,3 s en tout. */
const STAGGER = 90;
const FLIGHT = 620;
const PAGES_AT = 850;
const NAME_AT = 1350;
/** Le logo entier reste affiché une seconde. */
const LEAVE_AT = NAME_AT + FLIGHT + 1000;
const LEAVE = 300;
/** Attente maximale des images avant de commencer quand même. */
const LOAD_LIMIT = 1500;
const IMAGES = PIECES.length + PAGES.length + 1;

/** Une fois par démarrage : l'écran peut être recréé sans que l'application ait été fermée. */
let played = false;

/** À l'ouverture, le logo s'assemble morceau par morceau. Un appui passe l'animation. */
export function Intro() {
  const reduced = useReducedMotion();
  const [step, setStep] = useState<'loading' | 'playing' | 'leaving' | 'over'>(played || reduced ? 'over' : 'loading');
  const loaded = useRef(0);
  /** Sans attendre les images, les premiers morceaux arriveraient déjà en place. */
  const onImage = () => {
    if (++loaded.current === IMAGES) setStep((current) => (current === 'loading' ? 'playing' : current));
  };

  useEffect(() => {
    played = true;
    if (step === 'over') return;
    const [next, delay] = ({ loading: ['playing', LOAD_LIMIT], playing: ['leaving', LEAVE_AT], leaving: ['over', LEAVE] } as const)[step];
    const timer = setTimeout(() => setStep(next), delay);
    return () => clearTimeout(timer);
  }, [step]);

  if (step === 'over') return null;
  const arrive = (delay: number, from: object) => step === 'loading' ? styles.hidden : ({
    animationName: { from, to: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }, { scale: 1 }] } },
    animationDuration: FLIGHT,
    animationDelay: delay,
    animationFillMode: 'both' as const,
    animationTimingFunction: 'ease-out' as const,
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.screen, { opacity: step === 'leaving' ? 0 : 1, transitionProperty: 'opacity', transitionDuration: LEAVE }]}
      // Même fond que l'écran de démarrage d'Android : le passage de l'un à l'autre ne se voit pas.
      onLayout={() => SplashScreen.hide()}>
      <StatusBar style="light" />
      <Pressable accessibilityRole="button" accessibilityLabel="Bulléo, passer l’animation" onPress={() => setStep('leaving')} style={styles.content}>
        <Animated.View style={styles.mark}>
          {PIECES.map(({ source, x, y, turn }, index) => (
            <Animated.View
              key={turn + x + y}
              style={[
                StyleSheet.absoluteFill,
                arrive(index * STAGGER, { opacity: 0, transform: [{ translateX: x }, { translateY: y }, { rotate: `${turn}deg` }, { scale: 0.7 }] }),
              ]}>
              <Image source={source} style={styles.piece} contentFit="contain" onLoad={onImage} accessible={false} />
            </Animated.View>
          ))}
          {PAGES.map(({ source, x }) => (
            <Animated.View
              key={x}
              style={[
                StyleSheet.absoluteFill,
                arrive(PAGES_AT, { opacity: 0, transform: [{ translateX: x }, { translateY: 40 }, { rotate: '0deg' }, { scale: 0.6 }] }),
              ]}>
              <Image source={source} style={styles.piece} contentFit="contain" onLoad={onImage} accessible={false} />
            </Animated.View>
          ))}
        </Animated.View>
        <Animated.View style={[styles.name, arrive(NAME_AT, { opacity: 0, transform: [{ translateX: 0 }, { translateY: 24 }, { rotate: '0deg' }, { scale: 1 }] })]}>
          <Image source={require('@/assets/images/logo-word.png')} style={styles.word} contentFit="contain" onLoad={onImage} accessible={false} />
          <Text maxFontSizeMultiplier={1.2} style={styles.slogan}>MES COLLECTIONS À LIRE</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: themes.dark.background },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28 },
  mark: { width: 220, aspectRatio: 478 / 480 },
  piece: { flex: 1 },
  hidden: { opacity: 0 },
  name: { alignItems: 'center', gap: 12 },
  word: { width: 240, aspectRatio: 570 / 141 },
  slogan: { color: themes.dark.accent, fontSize: 14, lineHeight: 20, letterSpacing: 3, fontFamily: fonts.semiBold },
});
