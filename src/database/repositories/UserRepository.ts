import { UserProfile, IUserProfile, RelationshipTier } from '../models/UserProfile.js';

export class UserRepository {
  /**
   * Fetches user profile or creates a default 'Stranger' profile if new.
   */
  async getOrCreateUser(phoneNumber: string, pushName?: string, chatContextName?: string): Promise<IUserProfile> {
    let user = await UserProfile.findOne({ phoneNumber });

    if (!user) {
      user = await UserProfile.create({
        phoneNumber,
        pushName: pushName || 'Unknown',
        firstMetWhere: chatContextName || 'WhatsApp Chat',
        relationshipTier: 'Stranger',
        vibeScore: 50,
      });
    } else {
      user.lastInteractedAt = new Date();
      if (pushName && user.pushName !== pushName) {
        user.pushName = pushName;
      }
      await user.save();
    }

    return user;
  }

  /**
   * Adjusts the vibe score dynamically and shifts relationship tier accordingly.
   */
  async updateVibeScore(phoneNumber: string, scoreDelta: number): Promise<IUserProfile | null> {
    const user = await UserProfile.findOne({ phoneNumber });
    if (!user) return null;

    user.vibeScore = Math.max(0, Math.min(100, user.vibeScore + scoreDelta));

    // Dynamic Tier Escalation / De-escalation
    if (user.vibeScore <= 20) {
      user.relationshipTier = 'Enemy';
    } else if (user.vibeScore <= 35) {
      user.relationshipTier = 'Annoying';
    } else if (user.vibeScore <= 60) {
      user.relationshipTier = 'Acquaintance';
    } else if (user.vibeScore <= 85) {
      user.relationshipTier = 'Friend';
    } else {
      user.relationshipTier = 'Inner Circle';
    }

    return await user.save();
  }

  /**
   * Appends an observational note about the user.
   */
  async addNote(phoneNumber: string, note: string): Promise<IUserProfile | null> {
    return await UserProfile.findOneAndUpdate(
      { phoneNumber },
      { $addToSet: { notes: note } },
      { new: true }
    );
  }
}
