import { StyleSheet, View } from 'react-native';

import { Backdrop } from './Brand';
import { useTheme } from './theme';
import { Body, Button, Card } from './ui';

export function ErrorView(props: { title: string; message: string; onRetry: () => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Backdrop />
      <Card title={props.title}>
        <Body tone="danger">{props.message}</Body>
        <Body tone="muted">Vos données n’ont pas été supprimées.</Body>
        <Button label="Réessayer" onPress={props.onRetry} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({ container: { flex: 1, justifyContent: 'center', padding: 16 } });
