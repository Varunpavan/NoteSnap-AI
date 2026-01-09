
export interface NoteEntry {
  id: string;
  timestamp: number;
  title: string;
  thumbnailUrl?: string; // Small preview image
  originalImageUrl?: string; // High-res image (cleared after processing for storage reasons)
  ocrText: string;
  bullets: string[];
  definitions: { term: string; definition: string }[];
  examHighlights: string[];
  revisionSheet: string;
  flashcards: { question: string; answer: string }[];
  tags: string[];
}

export enum ProcessingStep {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  OCR = 'OCR',
  ANALYZING = 'ANALYZING',
  STRUCTURING = 'STRUCTURING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface ProcessingState {
  step: ProcessingStep;
  progress: number;
  message: string;
}
