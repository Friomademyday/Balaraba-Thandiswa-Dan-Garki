import { UserProfile, IUserProfile } from '../models/UserProfile.js';

export class UserRepository {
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

  async updateVibeScore(phoneNumber: string, scoreDelta: number): Promise<IUserProfile | null> {
    const user = await UserProfile.findOne({ phoneNumber });
    if (!user) return null;

    user.vibeScore = Math.max(0, Math.min(100, user.vibeScore + scoreDelta));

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

  async addNote(phoneNumber: string, note: string): Promise<IUserProfile | null> {
    return await UserProfile.findOneAndUpdate(
      { phoneNumber },
      { $addToSet: { notes: note } },
      { new: true }
    );
  }
}
