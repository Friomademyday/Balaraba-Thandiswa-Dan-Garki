import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  WASocket,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import { MessageIngestor } from './MessageIngestor.js';
import { env } from '../config/env.js';

const logger = pino({
  name: 'whatsapp-client',
  level: 'trace',
  serializers: {
    err: pino.stdSerializers.err,
  },
});

export class WhatsAppClient {
  public sock!: WASocket;
  public messageIngestor!: MessageIngestor;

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
      syncFullHistory: false,
    });

    this.sock.ev.on('creds.update', saveCreds);

    if (!this.sock.authState.creds.registered) {
      const phoneNumber = env.BOT_PHONE_NUMBER?.replace(/[^0-9]/g, '');

      if (!phoneNumber) {
        logger.error('BOT_PHONE_NUMBER is required in env when not authenticated yet.');
      } else {
        setTimeout(async () => {
          try {
            const code = await this.sock.requestPairingCode(phoneNumber);
            logger.info(`=========================================`);
            logger.info(`PAIRING CODE FOR THANDI: ${code}`);
            logger.info(`=========================================`);
          } catch (err) {
            logger.error({ err }, 'Failed to request pairing code.');
          }
        }, 3000);
      }
    }

    this.sock.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect } = update;
      if (connection === 'close') {
        const error = lastDisconnect?.error as Boom | undefined;
        const statusCode = error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        logger.error(
          {
            err: error,
            rawError: lastDisconnect?.error,
            statusCode,
            shouldReconnect,
            stack: error?.stack,
          },
          'WhatsApp Connection Closed with detailed diagnostics'
        );

        if (shouldReconnect) {
          this.initialize();
        }
      } else if (connection === 'open') {
        logger.info('WhatsApp connection established successfully.');
      }
    });

    if (this.sock.ws) {
      this.sock.ws.on('error', (err: any) => {
        logger.error({ err, stack: err?.stack }, 'Raw WebSocket Error Caught');
      });
    }

    // Instantiate MessageIngestor bound to the active socket
    this.messageIngestor = new MessageIngestor(this.sock);
  }
}
