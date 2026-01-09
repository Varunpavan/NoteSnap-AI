
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { NoteEntry } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

// We use Gemini 3 Flash for speed and cost-efficiency in an MVP
const MODEL_NAME = 'gemini-3-flash-preview';

/**
 * The core logic combines Vision/Document processing and Intelligence
 * to handle the "Lecture -> Knowledge Compression" requirement.
 */
export const processNoteImage = async (base64Data: string, mimeType: string): Promise<Partial<NoteEntry>> => {
  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: 'A concise title for the lecture notes' },
      ocrText: { type: Type.STRING, description: 'The raw but cleaned text extracted from handwriting or document' },
      bullets: { 
        type: Type.ARRAY, 
        items: { type: Type.STRING },
        description: 'Structured exam-ready bullet notes'
      },
      definitions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            term: { type: Type.STRING },
            definition: { type: Type.STRING }
          },
          required: ['term', 'definition']
        },
        description: 'Key terms and their academic definitions'
      },
      examHighlights: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Critical points likely to appear on exams'
      },
      revisionSheet: { type: Type.STRING, description: 'A 5-minute summary revision sheet in markdown' },
      flashcards: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            answer: { type: Type.STRING }
          },
          required: ['question', 'answer']
        },
        description: '5 high-impact study flashcards'
      },
      tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Relevant subjects/topics' }
    },
    required: ['title', 'ocrText', 'bullets', 'definitions', 'examHighlights', 'revisionSheet', 'flashcards', 'tags']
  };

  const prompt = `
    You are NoteSnap AI, a specialized Lecture-to-Knowledge Compression Engine for students.
    
    TASK:
    1. Perform OCR and semantic analysis on the attached file (Handwritten notes, whiteboard image, or PDF textbook/slides).
    2. Ignore noise, artifacts, and irrelevant drawings.
    3. Analyze the semantic meaning of the content.
    4. Structure the output into high-utility revision materials.
    
    OUTPUT REQUIREMENTS:
    - TITLE: Generate a professional academic title.
    - BULLETS: Convert concepts into logical, hierarchical bullet points.
    - DEFINITIONS: Identify academic terminology and provide textbook-level definitions.
    - EXAM HIGHLIGHTS: Predict what a professor would most likely test based on this content.
    - REVISION SHEET: A narrative "5-minute" summary designed for quick reading before class.
    - FLASHCARDS: Q&A pairs for active recall.
    - TAGS: Categorize by subject (e.g., Biology, Quantum Mechanics, History).
  `;

  const result: GenerateContentResponse = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: [
      {
        parts: [
          { inlineData: { mimeType: mimeType, data: base64Data } },
          { text: prompt }
        ]
      }
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: responseSchema,
      temperature: 0.2,
    }
  });

  try {
    const data = JSON.parse(result.text || '{}');
    return data;
  } catch (err) {
    console.error("Failed to parse AI response", err);
    throw new Error("AI Structure Failure: Response was not valid JSON");
  }
};
