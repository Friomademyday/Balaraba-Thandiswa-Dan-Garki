import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  WASocket,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import { MessageIngestor } from './MessageIngestor.js';
import { env } from '../config/env.js';

const logger = pino({ name: 'whatsapp-client', level: 'info' });

export class WhatsAppClient {
  public sock!: WASocket;
  private messageIngestor!: MessageIngestor;

  async initialize(): Promise<void> {
    const { state, saveCreds } = await useMultiFileAuthState('baileys_auth_info');

    this.sock = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }) as any,
    });

    this.sock.ev.on('creds.update', saveCreds);

    if (!this.sock.authState.creds.registered) {
      const rawNumber = env.BOT_PHONE_NUMBER || process.env.PHONE_NUMBER;
      const cleanNumber = rawNumber?.replace(/[^0-9]/g, '');

      if (!cleanNumber) {
        logger.error('BOT_PHONE_NUMBER is required in environment variables when not authenticated.');
      } else {
        setTimeout(async () => {
          try {
            const code = await this.sock.requestPairingCode(cleanNumber);
            console.log(`\n========================================`);
            console.log(`PAIRING CODE FOR THANDI: ${code}`);
            console.log(`========================================\n`);
          } catch (err) {
            logger.error({ err }, 'Failed to request pairing code.');
          }
        }, 3000);
      }
    }

    this.sock.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect } = update;
      if (connection === 'close') {
        const shouldReconnect =
          (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
        logger.warn({ shouldReconnect }, 'Connection closed.');
        if (shouldReconnect) {
          this.initialize();
        }
      } else if (connection === 'open') {
        logger.info('Thandi WhatsApp connection established successfully.');
      }
    });

    this.messageIngestor = new MessageIngestor(this.sock);

    this.sock.ev.on('messages.upsert', async (m) => {
      if (m.type === 'notify') {
        for (const msg of m.messages) {
          await this.messageIngestor.processIncomingMessage(msg);
        }
      }
    });
  }
}
