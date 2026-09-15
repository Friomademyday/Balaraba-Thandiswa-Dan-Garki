import { IUserProfile, RelationshipTier } from '../database/models/UserProfile.js';
import { UserRepository } from '../database/repositories/UserRepository.js';

export class FamiliarityEngine {
  private userRepo = new UserRepository();

  /**
   * Evaluates user input sentiment/behavior to update vibe score and tier.
   */
  async processInteraction(
    phoneNumber: string,
    delta: number,
    observationNote?: string
  ): Promise<IUserProfile | null> {
    const updatedUser = await this.userRepo.updateVibeScore(phoneNumber, delta);
    if (observationNote && updatedUser) {
      await this.userRepo.addNote(phoneNumber, observationNote);
    }
    return updatedUser;
  }

  /**
   * Generates a dynamic behavioral stance for Thandi based on how much she likes/knows the person.
   */
  getToneGuidance(user: IUserProfile): string {
    const tier: RelationshipTier = user.relationshipTier;
    const vibe = user.vibeScore;

    switch (tier) {
      case 'Enemy':
      case 'Annoying':
        return `You find this person annoying or toxic (Vibe Score: ${vibe}/100). Be dry, sarcastic, unbothered, short, or completely dismissive. Zero warmth.`;
      case 'Stranger':
        return `This person is a stranger (Vibe Score: ${vibe}/100). Be guarded, slightly playful or sarcastic, but keep boundaries intact.`;
      case 'Acquaintance':
        return `This person is an acquaintance. Casual, light banter, natural South African tone.`;
      case 'Friend':
        return `This person is a friend (Vibe Score: ${vibe}/100). Warm, humorous, tease them naturally, talk freely, use slang organically.`;
      case 'Inner Circle':
        return `This person is in your inner circle (Vibe Score: ${vibe}/100). Deep trust, open, affectionate/playful, banter freely, share secrets or gossip.`;
      default:
        return `Neutral interaction tone.`;
    }
  }
}
