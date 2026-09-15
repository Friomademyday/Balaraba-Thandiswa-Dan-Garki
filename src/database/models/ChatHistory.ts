import { Schema, model, Document } from 'mongoose';

export interface IChatMessage {
  senderId: string; // WhatsApp ID
  senderName: string;
  messageText: string;
  isThandi: boolean;
  timestamp: Date;
  hasMedia?: boolean;
}

export interface IChatHistory extends Document {
  chatId: string; // Group JID or DM JID
  isGroup: boolean;
  messages: IChatMessage[];
  lastActivity: Date;
}

const ChatMessageSchema = new Schema<IChatMessage>({
  senderId: { type: String, required: true },
  senderName: { type: String, required: true },
  messageText: { type: String, required: true },
  isThandi: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now },
  hasMedia: { type: Boolean, default: false },
});

const ChatHistorySchema = new Schema<IChatHistory>(
  {
    chatId: { type: String, required: true, unique: true, index: true },
    isGroup: { type: Boolean, default: false },
    messages: [ChatMessageSchema],
    lastActivity: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const ChatHistory = model<IChatHistory>('ChatHistory', ChatHistorySchema);
