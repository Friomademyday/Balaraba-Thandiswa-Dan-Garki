import mongoose from 'mongoose';
import pino from 'pino';

const logger = pino({ name: 'db-connection' });

export async function connectDatabase(uri: string): Promise<void> {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri);
    logger.info('Successfully connected to MongoDB.');
  } catch (error) {
    logger.error({ error }, 'Failed to connect to MongoDB.');
    process.exit(1);
  }

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB connection lost. Attempting to reconnect...');
  });

  mongoose.connection.on('error', (err) => {
    logger.error({ err }, 'MongoDB connection error.');
  });
}
