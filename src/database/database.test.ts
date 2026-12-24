import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { openNodeDriver } from '../../test/nodeDriver';
import { initializeDatabase } from './client';
import type { SqlDriver, SqlValue } from './driver';
import { migrations } from './migrations';
import { checkIntegrity, DatabaseTooRecentError, getSchemaVersion, migrate, MigrationError } from './migrator';
import { createSettingsRepository } from './repositories/settingsRepository';
import { createTransactionRunner } from './transaction';

const NOW = '2026-01-01T00:00:00.000Z';

async function insert(db: SqlDriver, table: string, values: Record<string, SqlValue>) {
  const row: Record<string, SqlValue> = { id: randomUUID(), ...values };
  const columns = Object.keys(row);
  await db.run(
    `INSERT INTO ${table} (${columns.join()}) VALUES (${columns.map(() => '?').join()})`,
    Object.values(row),
  );
  return row.id as string;
}
const stamps = { created_at: NOW, updated_at: NOW };
const addWork = (db: SqlDriver, title = 'Âme rouge') =>
  insert(db, 'works', { title, work_type: 'BD', ...stamps });
const addEdition = (db: SqlDriver, work_id: string, extra = {}) =>
  insert(db, 'editions', { work_id, title: 'Édition', ...stamps, ...extra });
const addCopy = (db: SqlDriver, edition_id: string) => insert(db, 'copies', { edition_id, ...stamps });

describe('migrations', () => {
  it('reproduisent exactement le SQL validé dans DATABASE.md', () => {
    const documented = [...readFileSync('DATABASE.md', 'utf8').matchAll(/```sql\n([\s\S]*?)```/g)];
    expect(migrations.map((m) => m.sql.trim())).toEqual(documented.map((m) => m[1]!.trim()));
  });

  it('sont numérotées sans trou', () => {
    expect(migrations.map((m) => m.version)).toEqual(migrations.map((_, i) => i + 1));
  });

  it('créent une base saine, puis ne font plus rien', async () => {
    const db = openNodeDriver();
    expect(await initializeDatabase(db)).toEqual({ from: 0, to: migrations.length });
    expect(await initializeDatabase(db)).toEqual({ from: migrations.length, to: migrations.length });
    expect(await checkIntegrity(db)).toEqual([]);
  });

  it.each(migrations.slice(0, -1).map((m) => m.version))(
    'conservent les données depuis la version %i, avec copie préalable',
    async (version) => {
      const db = openNodeDriver();
      await migrate(db, migrations.slice(0, version));
      const copy = await addCopy(db, await addEdition(db, await addWork(db)));
      const backup = jest.fn(async () => undefined);
      await initializeDatabase(db, { backup });
      expect(backup).toHaveBeenCalledWith(version);
      expect(await db.all('SELECT id FROM copies')).toEqual([{ id: copy }]);
      expect(await getSchemaVersion(db)).toBe(migrations.length);
    },
  );

  it('annulent entièrement une migration qui échoue', async () => {
    const db = openNodeDriver();
    await initializeDatabase(db);
    await addWork(db);
    const version = migrations.length + 1;
    const broken = { version, name: 'cassée', sql: 'CREATE TABLE extra (a); DELETE FROM works; SELECT * FROM absente;' };
    await expect(migrate(db, [...migrations, broken])).rejects.toThrow(MigrationError);
    expect(await getSchemaVersion(db)).toBe(version - 1);
    expect(await db.all('SELECT count(*) AS n FROM works')).toEqual([{ n: 1 }]);
    expect(await db.all("SELECT name FROM sqlite_master WHERE name = 'extra'")).toEqual([]);
    expect(await db.all('PRAGMA foreign_keys')).toEqual([{ foreign_keys: 1 }]);
  });

  it('refusent une migration qui casse une relation', async () => {
    const db = openNodeDriver();
    await initializeDatabase(db);
    await addEdition(db, await addWork(db));
    const version = migrations.length + 1;
    await expect(migrate(db, [...migrations, { version, name: 'orphelins', sql: 'DELETE FROM works;' }])).rejects.toThrow(
      'Relation cassée',
    );
    expect(await db.all('SELECT count(*) AS n FROM works')).toEqual([{ n: 1 }]);
  });

  it("refusent une base plus récente que l'application", async () => {
    const db = openNodeDriver();
    await db.exec('PRAGMA user_version = 99');
    await expect(initializeDatabase(db)).rejects.toThrow(DatabaseTooRecentError);
  });
});

it('range les œuvres déjà saisies dans « Mes BD »', async () => {
  const db = openNodeDriver();
  await migrate(db, migrations.slice(0, 6));
  const edition = await addEdition(db, await addWork(db));
  await initializeDatabase(db);
  expect(await db.all('SELECT e.id, k.name FROM editions e JOIN collections k ON k.id = e.collection_id')).toEqual([
    { id: edition, name: 'Mes BD' },
  ]);
  await expect(db.run('UPDATE editions SET collection_id = NULL')).rejects.toThrow('NOT NULL');
  await expect(db.run('DELETE FROM collections')).rejects.toThrow('FOREIGN KEY');
});

it('garde l’ordre de création des collections existantes', async () => {
  const db = openNodeDriver();
  await migrate(db, migrations.slice(0, 7));
  const add = (name: string, created_at: string) => insert(db, 'collections', { name, created_at, updated_at: created_at });
  await add('Seconde', '2999-01-02T00:00:00.000Z');
  await add('Première', '2999-01-01T00:00:00.000Z');
  await initializeDatabase(db);
  expect(await db.all('SELECT name, position FROM collections ORDER BY position')).toEqual([
    { name: 'Mes BD', position: 0 }, { name: 'Première', position: 1 }, { name: 'Seconde', position: 2 },
  ]);
});

describe('fichier de base', () => {
  let directory: string;
  beforeEach(() => (directory = mkdtempSync(join(tmpdir(), 'biblio-'))));
  afterEach(() => rmSync(directory, { recursive: true }));

  it('conserve les données après fermeture et se copie par VACUUM INTO', async () => {
    const path = join(directory, 'library.db');
    const copyPath = join(directory, 'copie.db');
    let db = openNodeDriver(path);
    await initializeDatabase(db);
    await createTransactionRunner(db).run((tx) => createSettingsRepository(db, () => NOW).set(tx, 'theme', 'dark'));
    await db.close();
    db = openNodeDriver(path);
    await initializeDatabase(db);
    expect(await createSettingsRepository(db, () => NOW).get('theme')).toBe('dark');
    await db.run('VACUUM INTO ?', [copyPath]);
    await db.close();
    expect(existsSync(copyPath)).toBe(true);
    const copy = openNodeDriver(copyPath);
    expect(await getSchemaVersion(copy)).toBe(migrations.length);
    await copy.close();
  });
});

describe('transactions', () => {
  it('annulent tout en cas d’erreur et laissent passer la suivante', async () => {
    const db = openNodeDriver();
    await initializeDatabase(db);
    const settings = createSettingsRepository(db, () => NOW);
    const { run } = createTransactionRunner(db);
    const failing = run(async (tx) => {
      await settings.set(tx, 'theme', 'dark');
      throw new Error('panne');
    });
    const following = run((tx) => settings.set(tx, 'libraryId', 'abc'));
    await expect(failing).rejects.toThrow('panne');
    await following;
    expect(await settings.get('theme')).toBeNull();
    expect(await settings.get('libraryId')).toBe('abc');
  });

  it('ne s’entremêlent jamais', async () => {
    const db = openNodeDriver();
    const { run } = createTransactionRunner(db);
    const log: string[] = [];
    const task = (name: string) => async () => {
      log.push(`${name} début`);
      await new Promise((resolve) => setTimeout(resolve, 5));
      log.push(`${name} fin`);
    };
    await Promise.all([run(task('a')), run(task('b'))]);
    expect(log).toEqual(['a début', 'a fin', 'b début', 'b fin']);
  });
});

describe('règles du schéma', () => {
  let db: SqlDriver;
  beforeEach(async () => {
    db = openNodeDriver();
    await initializeDatabase(db);
  });

  it('compte les tomes manquants, intégrale et réédition comprises', async () => {
    const series_id = await insert(db, 'series', { name: 'Blacksad', ...stamps });
    const entry = (volume_number: number, publication_status: string, extra = {}) =>
      insert(db, 'series_entries', {
        series_id, volume_number, sort_order: volume_number, publication_status,
        created_at: NOW, last_updated_at: NOW, ...extra,
      });
    const progress = async () => (await db.all<Record<string, number>>('SELECT * FROM v_series_progress'))[0]!;
    const first = await addWork(db);
    await addEdition(db, first);
    await entry(1, 'PUBLISHED', { work_id: first });
    const two = await entry(2, 'PUBLISHED');
    const three = await entry(3, 'PUBLISHED');
    await entry(4, 'PUBLISHED');
    await entry(5, 'ANNOUNCED');
    expect(await progress()).toMatchObject({ published_count: 4, missing_count: 4, upcoming_count: 1 });
    await addCopy(db, await addEdition(db, first, { edition_type: 'REISSUE' }));
    expect((await progress()).missing_count).toBe(3);
    const omnibus = await addEdition(db, await addWork(db, 'Intégrale'), { edition_type: 'OMNIBUS' });
    for (const id of [two, three]) {
      await db.run('INSERT INTO edition_coverage VALUES (?, ?)', [omnibus, id]);
    }
    await addCopy(db, omnibus);
    expect(await progress()).toMatchObject({ owned_count: 3, missing_count: 1 });
    await expect(entry(1, 'PUBLISHED')).rejects.toThrow('UNIQUE');
  });

  it('synchronise la disponibilité et interdit un double prêt', async () => {
    const copy_id = await addCopy(db, await addEdition(db, await addWork(db)));
    const borrower_id = await insert(db, 'borrowers', { name: 'Alex', ...stamps });
    const lend = () => insert(db, 'loans', { copy_id, borrower_id, loan_date: '2026-01-01', ...stamps });
    const status = async () => (await db.all<{ s: string }>('SELECT availability_status AS s FROM copies'))[0]!.s;
    await lend();
    expect(await status()).toBe('LOANED');
    await expect(lend()).rejects.toThrow('UNIQUE');
    await db.run("UPDATE loans SET actual_return_date = '2026-02-01'");
    expect(await status()).toBe('AVAILABLE');
    await expect(db.run('DELETE FROM copies')).rejects.toThrow('FOREIGN KEY');
  });

  it('valide les notes par demi-point', async () => {
    const work_id = await addWork(db);
    const rate = (rating: number) =>
      insert(db, 'reading_records', { work_id, rating, reading_status: 'READ', ...stamps });
    await rate(0);
    await rate(4.5);
    await expect(rate(4.3)).rejects.toThrow('CHECK');
    await expect(rate(5.5)).rejects.toThrow('CHECK');
  });
});
