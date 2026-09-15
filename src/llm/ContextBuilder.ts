import { PromptParser } from './PromptParser.js';
import { IUserProfile } from '../database/models/UserProfile.js';
import { IState } from '../database/models/State.js';
import { ParsedMessageContext } from '../messaging/MessageIngestor.js';

export class ContextBuilder {
  private promptParser = new PromptParser();

  /**
   * Constructs the full system prompt and user context string for the LLM payload.
   */
  public buildPayload(
    user: IUserProfile,
    state: IState,
    msgContext: ParsedMessageContext,
    memoriesFormatted: string,
    chatHistoryText: string,
    toneGuidance: string
  ) {
    const masterSystemInstruction = this.promptParser.getMasterPrompt();

    // Dynamic Runtime State Context Block
    const dynamicRuntimeState = `
[CURRENT_DYNAMIC_REALITY]
- Time of Day: ${new Date().toLocaleTimeString()} (South Africa Standard Time)
- Current Activity: ${state.currentActivity}
- Current Emotional Mood: ${state.mood}
- Current Energy Level: ${state.energyLevel}/100
- Recent Mood Trigger: ${state.lastMoodChangeReason || 'None'}

[INTERACTION_TARGET_PROFILE]
- Sender Name: ${msgContext.senderName} (WhatsApp Identifier resolved)
- Relationship Status: ${user.relationshipTier} (Vibe Score: ${user.vibeScore}/100)
- Observed Notes about User: ${user.notes.length > 0 ? user.notes.join('; ') : 'None yet'}
- Tone & Boundary Guidance: ${toneGuidance}
- Pestering/Spam Tag Count: ${msgContext.pesterCount > 1 ? `${msgContext.pesterCount} times in under 60 seconds!` : '1'}

[STORED_MEMORIES_ABOUT_SENDER]
${memoriesFormatted}

[CHAT_ENVIRONMENT]
- Chat Type: ${msgContext.isGroup ? `Group Chat ("${msgContext.groupName}")` : 'Direct Private Message'}
`;

    const fullSystemInstruction = `${masterSystemInstruction}\n\n${dynamicRuntimeState}`;

    const promptUserContent = `
[RECENT_CONVERSATION_BUFFER]
${chatHistoryText}

[INCOMING_MESSAGE]
Sender: ${msgContext.senderName}
Message: "${msgContext.messageText}"

Respond strictly as Balaraba-Thandiswa Dan-Garki ("Thandi"), applying your voice, messaging style, and current state.
`;

    return {
      systemInstruction: fullSystemInstruction,
      userPrompt: promptUserContent,
    };
  }
}
