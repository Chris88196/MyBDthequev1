export const MAX_RATING = 5;

export const starsText = (rating: number) => '★'.repeat(rating) + '☆'.repeat(MAX_RATING - rating);

export const ratingLabel = (rating: number | null) =>
  rating === null ? 'Pas encore notée' : `${rating} étoile${rating > 1 ? 's' : ''} sur ${MAX_RATING}`;
