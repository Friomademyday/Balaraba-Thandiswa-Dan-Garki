import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import pino from 'pino';

const logger = pino({ name: 'gemini-client' });

export class GeminiClient {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }

  /**
   * Generates Thandi's response using multimodal Gemini 2.5 Flash.
   */
  public async generateConsciousResponse(
    systemInstruction: string,
    userPrompt: string,
    mediaBuffer?: Buffer,
    mimeType?: string
  ): Promise<string> {
    try {
      const contents: any[] = [];

      // If an image/video is present, convert to inline Data Part
      if (mediaBuffer && mimeType) {
        contents.push({
          inlineData: {
            data: mediaBuffer.toString('base64'),
            mimeType: mimeType,
          },
        });
      }

      contents.push({ text: userPrompt });

      const response = await this.ai.models.generateContent({
        model: env.GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          temperature: 0.95, // High creativity and natural human variation
          topP: 0.9,
        },
      });

      return response.text || '';
    } catch (error) {
      logger.error({ error }, 'Gemini model generation failed.');
      return 'eish my phone is acting up, drop what you were saying again?';
    }
  }
}
