import { Memory, IMemory } from '../models/Memory.js';

export class MemoryRepository {
  /**
   * Stores a new extracted fact about a specific person.
   */
  async saveMemory(
    phoneNumber: string,
    fact: string,
    category: IMemory['category'] = 'general',
    sourceContext?: string
  ): Promise<IMemory> {
    // Avoid duplicate facts
    const existing = await Memory.findOne({ phoneNumber, fact });
    if (existing) return existing;

    return await Memory.create({
      phoneNumber,
      fact,
      category,
      sourceContext,
    });
  }

  /**
   * Retrieves all memories associated with a given user.
   */
  async getMemoriesForUser(phoneNumber: string, limit: number = 10): Promise<IMemory[]> {
    return await Memory.find({ phoneNumber })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
  }

  /**
   * Formats user memories into a clean string block for Gemini prompt injection.
   */
  async getFormattedUserContext(phoneNumber: string): Promise<string> {
    const memories = await this.getMemoriesForUser(phoneNumber);
    if (memories.length === 0) return 'No prior memories stored about this person.';

    return memories.map((m) => `- ${m.fact}`).join('\n');
  }
}
