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
      printQRInTerminal: true,
      logger: logger as any,
      browser: ['Thandi Core', 'Chrome', '1.0.0'],
    });

    this.sock.ev.on('creds.update', saveCreds);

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

    // Pass socket reference to MessageIngestor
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
