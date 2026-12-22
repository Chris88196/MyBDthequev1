import { recognizeText, type RecognizedBlock } from '../../../modules/text-recognition';

export type TextBlock = RecognizedBlock;

export interface TextRecognitionService {
  recognize(imageUri: string): Promise<TextBlock[]>;
}

export const localTextRecognition: TextRecognitionService = { recognize: recognizeText };
