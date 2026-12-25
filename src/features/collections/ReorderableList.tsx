import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type GestureResponderEvent, type ScrollViewInstance, type ViewInstance } from 'react-native';

import { dropIndex, moveItem } from './reorder';

interface Props<T extends { id: string }> {
  items: T[];
  /** `lift` : à appeler sur appui long pour commencer à déplacer cet élément. */
  renderItem: (item: T, lift: () => void, lifted: boolean) => ReactNode;
  onReorder: (ids: string[]) => void;
  footer?: ReactNode;
  gap: number;
}

/** Bande en haut et en bas où la liste défile toute seule, et vitesse par pas. */
const EDGE = 48;
const SCROLL_STEP = 8;
const SCROLL_EVERY_MS = 16;

/** Liste dont on change l'ordre par appui long puis glissement. */
export function ReorderableList<T extends { id: string }>({ items, renderItem, onReorder, footer, gap }: Props<T>) {
  const scroll = useRef<ScrollViewInstance>(null);
  const frame = useRef<ViewInstance>(null);
  const heights = useRef(new Map<string, number>());
  const [drag, setDrag] = useState<{ id: string; from: number; shift: number; /** Hauteurs au début du geste. */ sizes: number[] } | null>(null);
  /** Mesures du geste en cours, lues par le défilement automatique. */
  const gesture = useRef({ active: false, startY: 0, y: 0, top: 0, height: 0, offset: 0, startOffset: 0, content: 0 });

  const follow = () => {
    const { startY, y, offset, startOffset } = gesture.current;
    setDrag((current) => current && { ...current, shift: y - startY + offset - startOffset });
  };
  const lift = (id: string) => {
    if (items.length < 2) return;
    frame.current?.measureInWindow((_x, top, _width, height) => Object.assign(gesture.current, { top, height }));
    Object.assign(gesture.current, { active: true, startY: gesture.current.y, startOffset: gesture.current.offset });
    setDrag({
      id, from: items.findIndex((item) => item.id === id), shift: 0,
      sizes: items.map((item) => (heights.current.get(item.id) ?? 0) + gap),
    });
  };
  const drop = () => {
    if (!gesture.current.active) return;
    gesture.current.active = false;
    if (drag) {
      const to = dropIndex(drag.sizes, drag.from, drag.shift);
      if (to !== drag.from) onReorder(moveItem(items, drag.from, to).map(({ id }) => id));
    }
    setDrag(null);
  };

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const timer = setInterval(() => {
      const { y, top, height, offset, content } = gesture.current;
      if (!height) return;
      const step = y < top + EDGE ? -SCROLL_STEP : y > top + height - EDGE ? SCROLL_STEP : 0;
      const next = Math.min(Math.max(0, offset + step), Math.max(0, content - height));
      if (next === offset) return;
      gesture.current.offset = next;
      scroll.current?.scrollTo({ y: next, animated: false });
      follow();
    }, SCROLL_EVERY_MS);
    return () => clearInterval(timer);
  }, [dragging]);

  const to = drag ? dropIndex(drag.sizes, drag.from, drag.shift) : -1;
  /** Les voisins s'écartent pour montrer la place d'arrivée. */
  const shiftOf = (index: number) => {
    if (!drag) return 0;
    if (index === drag.from) return drag.shift;
    const size = drag.sizes[drag.from]!;
    return index > drag.from && index <= to ? -size : index < drag.from && index >= to ? size : 0;
  };
  const track = ({ nativeEvent }: GestureResponderEvent) => {
    gesture.current.y = nativeEvent.pageY;
  };

  return (
    <View
      ref={frame}
      style={styles.fill}
      onTouchStart={track}
      onTouchEnd={drop}
      // Une fois l'élément soulevé, le glissement ne va plus à la liste ni au bouton.
      onMoveShouldSetResponderCapture={() => gesture.current.active}
      onResponderTerminationRequest={() => false}
      onResponderMove={(event) => {
        track(event);
        follow();
      }}
      onResponderRelease={drop}
      onResponderTerminate={drop}>
      <ScrollView
        ref={scroll}
        scrollEnabled={!dragging}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          if (!gesture.current.active) gesture.current.offset = nativeEvent.contentOffset.y;
        }}
        onContentSizeChange={(_width, height) => {
          gesture.current.content = height;
        }}
        contentContainerStyle={[styles.content, { gap }]}>
        {items.map((item, index) => (
          <View
            key={item.id}
            onLayout={({ nativeEvent }) => heights.current.set(item.id, nativeEvent.layout.height)}
            style={[{ transform: [{ translateY: shiftOf(index) }] }, drag?.id === item.id && styles.lifted]}>
            <Row item={item} render={renderItem} onLift={lift} lifted={drag?.id === item.id} />
          </View>
        ))}
        {footer}
      </ScrollView>
    </View>
  );
}

function Row<T extends { id: string }>(props: { item: T; render: Props<T>['renderItem']; onLift: (id: string) => void; lifted: boolean }) {
  return props.render(props.item, () => props.onLift(props.item.id), props.lifted);
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  /** La marge du bas laisse voir la dernière ligne au-dessus du bouton flottant. */
  content: { padding: 16, paddingBottom: 88 },
  lifted: { zIndex: 1, elevation: 8 },
});
