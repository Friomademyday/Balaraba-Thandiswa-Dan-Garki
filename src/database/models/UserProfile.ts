import { Schema, model, Document } from 'mongoose';

export type RelationshipTier = 'Stranger' | 'Acquaintance' | 'Friend' | 'Inner Circle' | 'Annoying' | 'Enemy';

export interface IUserProfile extends Document {
  phoneNumber: string; // WhatsApp ID (e.g., "27821234567@s.whatsapp.net")
  pushName?: string;
  nickname?: string;
  relationshipTier: RelationshipTier;
  vibeScore: number; // Scale of 0 (Hates) to 100 (Deep Trust). Default: 50
  notes: string[]; // Key observations & impressions about the person
  firstMetWhere?: string; // e.g., "UCT Med Group", "Direct Message"
  firstMetAt: Date;
  lastInteractedAt: Date;
}

const UserProfileSchema = new Schema<IUserProfile>(
  {
    phoneNumber: { type: String, required: true, unique: true, index: true },
    pushName: { type: String },
    nickname: { type: String },
    relationshipTier: {
      type: String,
      enum: ['Stranger', 'Acquaintance', 'Friend', 'Inner Circle', 'Annoying', 'Enemy'],
      default: 'Stranger',
    },
    vibeScore: { type: Number, default: 50, min: 0, max: 100 },
    notes: [{ type: String }],
    firstMetWhere: { type: String, default: 'Unknown Chat' },
    firstMetAt: { type: Date, default: Date.now },
    lastInteractedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const UserProfile = model<IUserProfile>('UserProfile', UserProfileSchema);
