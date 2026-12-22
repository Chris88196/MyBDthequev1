import { fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorView } from './ErrorView';
import { Button } from './ui';

it("affiche l'erreur et permet de réessayer", async () => {
  const onRetry = jest.fn();
  await render(<ErrorView title="Erreur" message="Base illisible" onRetry={onRetry} />);
  expect(screen.getByText('Base illisible')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

it('ignore les appuis pendant un traitement', async () => {
  const onPress = jest.fn();
  await render(<Button label="Envoyer" busy onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer' }));
  expect(onPress).not.toHaveBeenCalled();
});
