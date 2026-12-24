import { normalizeText } from '@/utils/text';

import type { TextBlock } from './textRecognition';

export interface CoverText {
  /** Lignes lues, de la plus grande à la plus petite. */
  lines: string[];
  /** Celles à chercher d'emblée. */
  chosen: string[];
}

const MAX_LINES = 10;
/** Une ligne bien plus petite que la plus grande est rarement le titre. */
const TITLE_RATIO = 0.45;
const MAX_CHOSEN = 2;
/** Marques d'éditeurs, imprimées sur la couverture mais absentes des titres. */
const PUBLISHERS = new Set([
  'dargaud', 'dupuis', 'glenat', 'casterman', 'delcourt', 'soleil', 'lombard', 'le lombard', 'bamboo', 'hachette', 'gallimard', 'futuropolis',
  'ankama', 'kana', 'pika', 'ki-oon', 'kurokawa', 'panini', 'panini comics', 'urban comics', 'lucky comics', 'albert rene', 'les editions albert rene',
  'humanoides associes', 'les humanoides associes', 'fluide glacial', 'vents d\'ouest', 'grand angle', 'rue de sevres', 'sarbacane', 'folio',
  'le livre de poche', 'pocket', 'j\'ai lu', 'points', '10/18', 'actes sud', 'flammarion', 'grasset', 'albin michel', 'robert laffont', 'seuil',
]);

/** Classe le texte d'une couverture par taille : le titre et la série y sont presque toujours les plus gros. */
export function readCoverLines(blocks: TextBlock[]): CoverText {
  const seen = new Set<string>();
  const lines = blocks
    .flatMap(({ text, box }) => {
      const parts = text.split('\n');
      return parts.map((part) => ({ text: part.replace(/\s+/g, ' ').trim(), size: box.height / parts.length }));
    })
    .sort((a, b) => b.size - a.size)
    .filter(({ text }) => {
      const key = normalizeText(text);
      if (!/\p{L}{2}|^\d{1,3}$/u.test(text) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_LINES);
  const titles = lines.filter(({ text }) => /\p{L}{2}/u.test(text) && !PUBLISHERS.has(normalizeText(text)));
  return {
    lines: lines.map(({ text }) => text),
    chosen: titles.filter(({ size }) => size >= titles[0]!.size * TITLE_RATIO).slice(0, MAX_CHOSEN).map(({ text }) => text),
  };
}
