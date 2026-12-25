/** Réunit les appels rapprochés en un seul, à la fin du délai. */
export function throttle(task: () => void, milliseconds: number): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return () => {
    timer ??= setTimeout(() => {
      timer = null;
      task();
    }, milliseconds);
  };
}
