import type { UncoveredBook } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

export interface CoverReport {
  id: string;
  title: string;
  outcome: 'found' | 'none' | 'noIsbn' | 'failed';
  /** Cause d'un échec. */
  detail?: string;
}

interface Dependencies {
  findCover: (isbn: string) => Promise<string | null>;
  addCover: (id: string, coverUri: string) => Promise<void>;
}

/** Cherche les couvertures une par une, pour ménager les sources. L'échec d'un livre n'arrête pas les suivants. */
export async function searchCovers(
  books: UncoveredBook[],
  { findCover, addCover }: Dependencies,
  onReport: (report: CoverReport) => void,
  isStopped: () => boolean,
): Promise<void> {
  for (const { id, title, isbn } of books) {
    if (isStopped()) return;
    const search = async (): Promise<Pick<CoverReport, 'outcome' | 'detail'>> => {
      if (!isbn) return { outcome: 'noIsbn' };
      try {
        const uri = await findCover(isbn);
        if (!uri) return { outcome: 'none' };
        await addCover(id, uri);
        return { outcome: 'found' };
      } catch (cause) {
        return { outcome: 'failed', detail: errorMessage(cause) };
      }
    };
    onReport({ id, title, ...(await search()) });
  }
}
