/** Caractères 0x80 à 0x9F de Windows-1252 ; les autres sont ceux d'Unicode. */
const WINDOWS_1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

/** UTF-8, sinon l'encodage d'Excel sous Windows quand il enregistre en CSV simple. */
export function decodeText(bytes: Uint8Array): string {
  const text = new TextDecoder().decode(bytes);
  if (!text.includes('\uFFFD')) return text;
  const parts: string[] = [];
  for (const byte of bytes) parts.push(byte >= 0x80 && byte <= 0x9f ? WINDOWS_1252[byte - 0x80]! : String.fromCharCode(byte));
  return parts.join('');
}
