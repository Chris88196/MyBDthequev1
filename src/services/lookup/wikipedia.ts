import { seriesKey } from './seriesName';

export interface WikipediaSeries {
  /** Null si l'article ne donne pas un nombre clair. */
  total: number | null;
  /** Adresse de l'article. */
  url: string;
  imageUrl: string | null;
}

/** Les six articles les plus proches, réduits à leur introduction : c'est là que se trouve la fiche de la série. */
export const wikipediaUrl = (name: string) =>
  'https://fr.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&generator=search&gsrlimit=6' +
  '&prop=revisions%7Cpageimages&rvprop=content&rvslots=main&rvsection=0&piprop=thumbnail&pithumbsize=500' +
  `&gsrsearch=${encodeURIComponent(`${name} bande dessinée`)}`;

const COMIC = /\{\{\s*Infobox (?:Bande dessinée|Animation et bande dessinée asiatiques)/i;
/** La même fiche sert aux séries et aux albums isolés. */
const SINGLE_ALBUM = /^\s*\|\s*charte\s*=\s*album\b/im;
const COUNT = /^\s*\|\s*(?:nombre d['’]albums|nb_volumes)\s*=(.*)$/im;

/** Recherche ouverte dans le navigateur quand l'article de la série n'est pas connu. */
export const wikipediaSearchPage = (name: string) =>
  `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(`${name} bande dessinée`)}`;

/** Garde l'article de bande dessinée qui porte le nom de la série. */
export function parseWikipedia(json: any, name: string): WikipediaSeries | null {
  const pages: any[] = [...(json?.query?.pages ?? [])].sort((a, b) => a.index - b.index);
  for (const page of pages) {
    const text: string = page.revisions?.[0]?.slots?.main?.content ?? '';
    if (seriesKey(page.title) !== seriesKey(name) || !COMIC.test(text) || SINGLE_ALBUM.test(text)) continue;
    const imageUrl: string | null = page.thumbnail?.source ?? null;
    // Un logo sur fond transparent deviendrait noir une fois converti en JPEG.
    return {
      total: toCount(COUNT.exec(text)?.[1] ?? '') || null,
      url: `https://fr.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
      imageUrl: imageUrl && /\.jpe?g(?:\?|$)/i.test(imageUrl) ? imageUrl : null,
    };
  }
  return null;
}

/** « 7 + 3 hors-série » vaut 7, « {{nobr|24 albums}} » vaut 24 ; « {{41e|album}} » n'est pas un nombre d'albums. */
const toCount = (value: string) => Number(/^(?:\{\{nobr\|)?['\s]*(\d{1,4})(?!\d)/i.exec(value.trim())?.[1] ?? 0);
