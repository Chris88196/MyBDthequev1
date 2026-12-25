/** Mise à jour à faire. `ids` absent : la liste est établie au moment de commencer. */
export type UpdateJob = { id: string } & (
  | { kind: 'books'; ids: string[] }
  /** `ofBooks` : séries de ces œuvres ; sans lui ni `ids`, toutes les séries. */
  | { kind: 'series'; ids?: string[]; ofBooks?: string[] }
);
