/* global jest */
// Reanimated a besoin de son module natif, absent sous Jest. L'application n'en utilise que ces éléments :
// les composants sont affichés sans animation.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component) => component },
    FadeInDown: { duration: () => undefined },
    useReducedMotion: () => false,
  };
});
