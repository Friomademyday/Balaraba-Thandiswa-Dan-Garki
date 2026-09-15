import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('3000'),
  GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY is required.'),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash'),
  MONGODB_URI: z.string().url('MONGODB_URI must be a valid MongoDB connection string.'),
  WA_SESSION_DATA_BASE64: z.string().optional(),
  BOT_PHONE_NUMBER: z.string().optional(),
  WA_OWNER_PHONE_NUMBER: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

export const env = envSchema.parse(process.env);
