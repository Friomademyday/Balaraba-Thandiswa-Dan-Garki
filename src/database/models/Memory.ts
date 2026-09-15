import { Schema, model, Document } from 'mongoose';

export interface IMemory extends Document {
  phoneNumber: string; // Linked user
  fact: string; // Concise extracted detail (e.g., "Studying law at UCT")
  category: 'personal' | 'preference' | 'relationship' | 'event' | 'general';
  confidence: number; // 0.0 to 1.0
  sourceContext?: string; // Quote or context where it was mentioned
  createdAt: Date;
}

const MemorySchema = new Schema<IMemory>(
  {
    phoneNumber: { type: String, required: true, index: true },
    fact: { type: String, required: true },
    category: {
      type: String,
      enum: ['personal', 'preference', 'relationship', 'event', 'general'],
      default: 'general',
    },
    confidence: { type: Number, default: 1.0 },
    sourceContext: { type: String },
  },
  { timestamps: true }
);

export const Memory = model<IMemory>('Memory', MemorySchema);
