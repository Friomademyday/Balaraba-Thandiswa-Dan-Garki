import { GoogleGenAI } from '@google/genai';
import { MemoryRepository } from '../database/repositories/MemoryRepository.js';
import pino from 'pino';

const logger = pino({ name: 'extraction-engine' });

export class ExtractionEngine {
  private ai: GoogleGenAI;
  private memoryRepo = new MemoryRepository();

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async extractAndStoreFacts(
    phoneNumber: string,
    senderName: string,
    messageText: string
  ): Promise<void> {
    try {
      if (messageText.trim().length < 10) return;

      const prompt = `
Extract concise factual details about the user from this message if present.
User Name: ${senderName}
Message: "${messageText}"

Rules:
1. Extract facts like locations, hobbies, profession, relationships, pet names, likes/dislikes.
2. Return ONLY a JSON array of string facts. If no facts exist, return [].
3. Example output: ["Lives in Rondebosch", "Drives a Volkswagen Golf", "Studying law"]
`;

      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });

      const rawJson = response.text;
      if (!rawJson) return;

      const facts: string[] = JSON.parse(rawJson);

      for (const fact of facts) {
        if (fact && fact.trim().length > 0) {
          await this.memoryRepo.saveMemory(phoneNumber, fact.trim(), 'personal', messageText);
          logger.info({ phoneNumber, fact }, 'Extracted new memory fact about user.');
        }
      }
    } catch (error) {
      logger.error({ error, phoneNumber }, 'Failed to extract facts asynchronously.');
    }
  }
}
