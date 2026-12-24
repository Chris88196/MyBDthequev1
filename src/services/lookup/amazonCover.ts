import { toIsbn10 } from '@/services/isbn/isbn';

/**
 * Adresse publique d'image, non documentée par Amazon : à n'essayer qu'en dernier. Elle ne connaît que les
 * ISBN à dix chiffres, donc pas les livres en 979. Une image d'un pixel signifie « pas de couverture ».
 */
export const amazonCovers = (isbn: string) => {
  const isbn10 = toIsbn10(isbn);
  return isbn10 ? [`https://images-na.ssl-images-amazon.com/images/P/${isbn10}.08.LZZZZZZZ.jpg`] : [];
};
