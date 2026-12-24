import { checkIntegrity } from '@/database/migrator';

import { openNodeDriver } from '../../../../test/nodeDriver';
import { runCatalogBenchmark } from './catalogBenchmark';

it('crée 10 000 livres cohérents et mesure les écrans', async () => {
  const db = openNodeDriver();
  const timings = await runCatalogBenchmark(db, 10_000, () => undefined);
  expect(timings.map((timing) => timing.label)).toEqual(['Recherche', 'Tri par série', 'Séries réunies', 'Tris', 'Suite de la liste après 1 200 œuvres', 'Séries']);
  expect(await db.all('SELECT count(*) AS n FROM editions')).toEqual([{ n: 10_000 }]);
  expect(await checkIntegrity(db)).toEqual([]);
  if (process.env.SHOW_TIMINGS) console.log(timings);
  await db.close();
});
