import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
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
    const { version } = await fetchLatestBaileysVersion();

    this.sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger as any),
      },
      printQRInTerminal: false,
      logger: logger as any,
      browser: ['Ubuntu', 'Chrome', '22.04.5'],
    });

    this.sock.ev.on('creds.update', saveCreds);

    if (!this.sock.authState.creds.registered) {
      const phoneNumber = env.BOT_PHONE_NUMBER?.replace(/\D/g, '');

      if (!phoneNumber) {
        logger.error('BOT_PHONE_NUMBER is required in env when not authenticated yet.');
      } else {
        setTimeout(async () => {
          try {
            const code = await this.sock.requestPairingCode(phoneNumber);
            const formattedCode = code?.match(/.{1,4}/g)?.join('-') || code;
            logger.info(`=========================================`);
            logger.info(`YOUR WHATSAPP PAIRING CODE IS: ${formattedCode}`);
            logger.info(`=========================================`);
          } catch (err) {
            logger.error({ err }, 'Failed to request pairing code.');
          }
        }, 6000);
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
        logger.info('WhatsApp connection established successfully.');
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
