import { IUserProfile } from '../database/models/UserProfile.js';
import { IState } from '../database/models/State.js';

export interface DecisionResult {
  shouldReply: boolean;
  reason: string;
  delayMs: number;
}

export class DecisionEngine {
  /**
   * Evaluates incoming message context to make an autonomous decision on whether to reply.
   */
  evaluate(
    isDirectMessage: boolean,
    isDirectlyMentioned: boolean,
    containsNameDrop: boolean,
    user: IUserProfile,
    state: IState,
    messageText: string
  ): DecisionResult {
    // Rule 1: If sleeping, 95% ignore rate unless it's an Inner Circle emergency
    if (state.currentActivity === 'Sleeping' && user.relationshipTier !== 'Inner Circle') {
      const roll = Math.random();
      if (roll > 0.05) {
        return { shouldReply: false, reason: 'Thandi is sleeping and ignoring chat.', delayMs: 0 };
      }
    }

    // Rule 2: Enemies or Annoying users have very low reply chances in group chats
    if (!isDirectMessage && (user.relationshipTier === 'Annoying' || user.relationshipTier === 'Enemy')) {
      if (Math.random() > 0.15) {
        return { shouldReply: false, reason: 'Ignoring someone annoying/enemy in group chat.', delayMs: 0 };
      }
    }

    // Rule 3: Direct Messages always get an answer eventually (unless energy is 0)
    if (isDirectMessage) {
      return {
        shouldReply: true,
        reason: 'Direct Message received.',
        delayMs: this.calculateTypingDelay(messageText, user, state),
      };
    }

    // Rule 4: Group Chat Mentions or Name Drops
    if (isDirectlyMentioned || containsNameDrop) {
      // High chance to reply if tagged
      const replyProbability = state.mood === 'Irritated' ? 0.6 : 0.9;
      if (Math.random() <= replyProbability) {
        return {
          shouldReply: true,
          reason: 'Mentioned or name-dropped in group chat.',
          delayMs: this.calculateTypingDelay(messageText, user, state),
        };
      }
    }

    // Rule 5: Autonomous side-comment on group chat (~12% chance if energy > 40)
    if (state.energyLevel > 40 && Math.random() < 0.12) {
      return {
        shouldReply: true,
        reason: 'Autonomous impulse to comment in group chat.',
        delayMs: this.calculateTypingDelay(messageText, user, state),
      };
    }

    return { shouldReply: false, reason: 'Chose not to engage in group banter.', delayMs: 0 };
  }

  /**
   * Simulates human reading & typing delay before sending.
   */
  private calculateTypingDelay(text: string, user: IUserProfile, state: IState): number {
    const baseDelay = 1500; // Minimum 1.5s reading time
    const characterDelay = Math.min(text.length * 40, 4000); // Max 4s extra for long text
    const vibeMultiplier = user.relationshipTier === 'Inner Circle' ? 0.8 : 1.2; // Quicker to close friends
    const energyMultiplier = state.energyLevel < 30 ? 1.5 : 1.0; // Slower when exhausted

    return Math.floor((baseDelay + characterDelay) * vibeMultiplier * energyMultiplier);
  }
}
