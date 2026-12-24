import { requireNativeModule } from 'expo';

export interface RecognizedBlock {
  text: string;
  /** En pixels de l'image redressée, origine en haut à gauche. */
  box: { x: number; y: number; width: number; height: number };
}

const native = requireNativeModule<{
  recognize(uri: string): Promise<RecognizedBlock[]>;
  scanBarcodes(uri: string): Promise<string[]>;
}>('TextRecognition');

/** Reconnaissance locale : ML Kit embarqué sur Android, Vision sur iOS. */
export function recognizeText(uri: string): Promise<RecognizedBlock[]> {
  return native.recognize(uri);
}

/** Codes-barres EAN-13 présents sur l'image, dans n'importe quel sens. */
export function scanBarcodes(uri: string): Promise<string[]> {
  return native.scanBarcodes(uri);
}
