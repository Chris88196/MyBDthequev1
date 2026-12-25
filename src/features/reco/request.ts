import type { CollectionItem } from '@/types/catalog';

export const PROPOSALS = 10;
/** Au-delà, la demande serait trop longue à partager : les œuvres notées passent d'abord. */
const MAX_LINES = 800;

type Work = Pick<CollectionItem, 'title' | 'series' | 'volume' | 'authors' | 'rating'>;

/** Texte à envoyer à l'IA : la demande, la collection avec ses notes et la forme de la réponse attendue. */
export function buildRequest(pitch: string, works: Work[]): string {
  const lines = describe(works);
  const kept = lines.slice(0, MAX_LINES);
  return `Conseille-moi des œuvres à lire, similaires à ma collection, en suivant ma demande.

Ma demande : ${oneLine(pitch) || 'aucune en particulier, appuie-toi sur ma collection.'}

Ma collection, avec mes notes sur 5 :
${kept.join('\n') || '(vide)'}${lines.length > kept.length ? `\n(et ${lines.length - kept.length} autres, non listées)` : ''}

Règles :
- Propose exactement ${PROPOSALS} œuvres publiées en français. Ma demande passe avant tout ; les notes disent ce que j’aime (4 ou 5) et ce qui m’a déplu (1 ou 2).
- Uniquement des œuvres qui ont eu du succès, auprès du public ou de la critique.
- Aucune œuvre de ma collection, ni un autre tome d’une série que j’ai déjà. Une seule proposition par série : son premier tome.
- Seulement des œuvres dont tu es certain qu’elles existent, avec leur titre et leurs auteurs exacts.
- La raison : une phrase de 25 mots au plus, en me vouvoyant, liée à ma demande ou à une œuvre de ma collection.

Réponds seulement par un bloc de code de ${PROPOSALS} lignes, sans numéro ni autre texte. Sur chaque ligne, quatre parties séparées par « | », avec un tiret si l’œuvre n’a pas de série :
Titre | Série | Auteurs séparés par des virgules | Raison`;
}

/** Une ligne par série ou par œuvre seule ; les notées d'abord, de la meilleure à la moins bonne. */
function describe(works: Work[]): string[] {
  const groups = new Map<string, Work[]>();
  works.forEach((work, index) => {
    const key = work.series ? `s:${work.series}` : `o:${index}`;
    groups.set(key, [...(groups.get(key) ?? []), work]);
  });
  return [...groups.values()]
    .map((group) => {
      const [first] = group as [Work];
      const ratings = group.flatMap(({ rating }) => (rating === null ? [] : [rating]));
      const rating = ratings.length ? Math.round((ratings.reduce((sum, value) => sum + value, 0) / ratings.length) * 2) / 2 : null;
      const volumes = [...new Set(group.flatMap(({ volume }) => (volume === null ? [] : [volume])))].sort((a, b) => a - b);
      const name = first.series ? `Série ${first.series}` : first.title;
      const facts = [
        first.authors ? ` (${first.authors})` : '',
        volumes.length ? `, ${volumes.length > 1 ? 'tomes' : 'tome'} ${ranges(volumes)}` : '',
        rating === null ? ', non noté' : `, note ${String(rating).replace('.', ',')}/5`,
      ];
      return { rating, line: `- ${oneLine(name + facts.join(''))}` };
    })
    .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
    .map(({ line }) => line);
}

/** « 1 à 3, 5 ». */
const ranges = (sorted: number[]) =>
  sorted
    .reduce<[number, number][]>((all, value) => {
      const last = all.at(-1);
      if (last && value === last[1] + 1) last[1] = value;
      else all.push([value, value]);
      return all;
    }, [])
    .map(([from, to]) => (from === to ? `${from}` : `${from} à ${to}`))
    .join(', ');

/** La barre sépare les parties de la réponse : elle ne doit pas venir d'un titre. */
const oneLine = (text: string) => text.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
