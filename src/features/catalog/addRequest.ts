/**
 * ISBN choisi sur un autre écran, à chercher dans l'onglet Ajouter. Il ne passe pas par l'adresse de l'écran : elle
 * garderait l'ancien numéro, et la recherche recommencerait à chaque fiche vidée.
 */
let pending: string | null = null;

/** À appeler juste avant d'ouvrir l'onglet Ajouter. */
export const requestAdd = (isbn: string) => {
  pending = isbn;
};

/** Renvoie la demande en attente une seule fois. */
export function takeAddRequest(): string | null {
  const isbn = pending;
  pending = null;
  return isbn;
}
