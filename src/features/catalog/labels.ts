import type { AuthorRole, Condition, EditionType, WorkType } from '@/types/catalog';

export const workTypeLabels: Record<WorkType, string> = {
  BD: 'BD', MANGA: 'Manga', NOVEL: 'Roman', BOOK: 'Livre', OTHER: 'Autre',
};
export const editionTypeLabels: Record<EditionType, string> = {
  ORIGINAL: 'Originale', REISSUE: 'Réédition', OMNIBUS: 'Intégrale', COLLECTOR: 'Collector', POCKET: 'Poche', OTHER: 'Autre',
};
export const roleLabels: Record<AuthorRole, string> = {
  WRITER: 'Scénariste', ARTIST: 'Dessinateur', ILLUSTRATOR: 'Illustrateur', TRANSLATOR: 'Traducteur', AUTHOR: 'Auteur', OTHER: 'Autre',
};
export const conditionLabels: Record<Condition, string> = {
  NEW: 'Neuf', VERY_GOOD: 'Très bon', GOOD: 'Bon', FAIR: 'Moyen', POOR: 'Mauvais',
};
