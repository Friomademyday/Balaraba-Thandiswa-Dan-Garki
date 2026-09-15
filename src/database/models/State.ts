import { Schema, model, Document } from 'mongoose';

export type MoodType = 'Chill' | 'Hyper' | 'Stressed' | 'Irritated' | 'Exhausted' | 'Sarcastic' | 'Vulnerable';
export type ActivityType = 'Lectures' | 'Studying' | 'Clinicals' | 'Chilling' | 'Sleeping' | 'Out with Zoe';

export interface IState extends Document {
  key: string; // Always "thandi_global_state"
  mood: MoodType;
  energyLevel: number; // 0 to 100
  currentActivity: ActivityType;
  lastMoodChangeReason?: string;
  updatedAt: Date;
}

const StateSchema = new Schema<IState>(
  {
    key: { type: String, required: true, unique: true, default: 'thandi_global_state' },
    mood: {
      type: String,
      enum: ['Chill', 'Hyper', 'Stressed', 'Irritated', 'Exhausted', 'Sarcastic', 'Vulnerable'],
      default: 'Chill',
    },
    energyLevel: { type: Number, default: 80, min: 0, max: 100 },
    currentActivity: {
      type: String,
      enum: ['Lectures', 'Studying', 'Clinicals', 'Chilling', 'Sleeping', 'Out with Zoe'],
      default: 'Chilling',
    },
    lastMoodChangeReason: { type: String },
  },
  { timestamps: true }
);

export const State = model<IState>('State', StateSchema);
