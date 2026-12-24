import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { fonts } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Card } from '@/components/ui';
import { DEFAULT_SUMMARY_LINES, type AppSettings } from '@/database/repositories/settingsRepository';

/** Résumé coupé au nombre de lignes des Paramètres. Un appui l'ouvre en entier, un autre le referme. */
export function Summary({ text }: { text: string }) {
  const { settings } = useContainer();
  const [limit, setLimit] = useState<AppSettings['summaryLines'] | null>(null);
  const [lines, setLines] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    settings.get('summaryLines').then((value) => setLimit(value ?? DEFAULT_SUMMARY_LINES), () => setLimit(DEFAULT_SUMMARY_LINES));
  }, [settings]);

  if (limit === null) return null;
  const long = limit > 0 && lines > limit;
  return (
    <Card title="Résumé">
      <Touchable
        disabled={!long}
        dimmed={false}
        accessibilityRole={long ? 'button' : undefined}
        accessibilityState={{ expanded: long ? open : undefined }}
        accessibilityHint={long ? (open ? 'Réduire le résumé' : 'Afficher tout le résumé') : undefined}
        onPress={() => setOpen(!open)}>
        <Body lines={limit > 0 && !open ? limit : undefined}>{text}</Body>
        {long ? <Body tone="highlight">{open ? 'Réduire' : 'Lire la suite'}</Body> : null}
        {/* Copie invisible : seul moyen de connaître le nombre de lignes du texte entier. */}
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.measure}>
          <Text testID="mesure" onTextLayout={({ nativeEvent }) => setLines(nativeEvent.lines.length)} style={styles.text}>
            {text}
          </Text>
        </View>
      </Touchable>
    </Card>
  );
}

const styles = StyleSheet.create({
  measure: { position: 'absolute', left: 0, right: 0, height: 0, overflow: 'hidden', opacity: 0 },
  /** Comme `Body`. */
  text: { fontSize: 16, lineHeight: 24, fontFamily: fonts.regular },
});
