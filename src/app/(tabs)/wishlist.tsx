import { EmptyState } from '@/components/Brand';
import { Body, Screen } from '@/components/ui';

export default function WishlistScreen() {
  return (
    <Screen title="Souhaits">
      <EmptyState>
        <Body tone="muted">La liste de souhaits arrive en phase 3.</Body>
      </EmptyState>
    </Screen>
  );
}
