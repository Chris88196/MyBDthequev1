import { migration0001 } from './0001_catalogue';
import { migration0002 } from './0002_search';
import { migration0003 } from './0003_personal';
import { migration0004 } from './0004_tracking';
import { migration0005 } from './0005_series_image';
import { migration0006 } from './0006_rating_series';
import { migration0007 } from './0007_collections';
import { migration0008 } from './0008_collection_order';
import { migration0009 } from './0009_author_key';
import { migration0010 } from './0010_sync';
import type { Migration } from './types';

export type { Migration };
export const migrations: readonly Migration[] = [
  migration0001,
  migration0002,
  migration0003,
  migration0004,
  migration0005,
  migration0006,
  migration0007,
  migration0008,
  migration0009,
  migration0010,
];
