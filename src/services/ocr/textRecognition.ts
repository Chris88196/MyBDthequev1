import { recognizeText, scanBarcodes, type RecognizedBlock } from '../../../modules/text-recognition';

export type TextBlock = RecognizedBlock;

export interface TextRecognitionService {
  recognize(imageUri: string): Promise<TextBlock[]>;
  scanBarcodes(imageUri: string): Promise<string[]>;
}

export const localTextRecognition: TextRecognitionService = { recognize: recognizeText, scanBarcodes };
