import { WASocket, WAMessage, downloadMediaMessage } from '@whiskeysockets/baileys';
import pino from 'pino';

const logger = pino({ name: 'message-ingestor' });

export interface ParsedMessageContext {
  chatId: string;
  isGroup: boolean;
  groupName?: string;
  senderId: string;
  senderName: string;
  messageText: string;
  isDirectlyMentioned: boolean;
  containsNameDrop: boolean;
  mediaBuffer?: Buffer;
  mimeType?: string;
  pesterCount: number;
}

const pesterTracker = new Map<string, { count: number; lastTime: number }>();
const groupNameCache = new Map<string, string>();

export class MessageIngestor {
  constructor(private sock: WASocket) {}

  async processIncomingMessage(msg: WAMessage): Promise<ParsedMessageContext | null> {
    try {
      if (!msg || !msg.message || msg.key.fromMe) return null;

      const chatId = msg.key.remoteJid;
      if (!chatId || chatId.endsWith('@status')) return null;

      const isGroup = chatId.endsWith('@g.us');
      const senderId = isGroup ? (msg.key.participant || chatId) : chatId;
      const senderName = msg.pushName || 'Unknown Contact';

      // Safely unwrap ephemeral or view-once messages
      const messageContent =
        msg.message.ephemeralMessage?.message ||
        msg.message.viewOnceMessage?.message ||
        msg.message;

      const messageText =
        messageContent.conversation ||
        messageContent.extendedTextMessage?.text ||
        messageContent.imageMessage?.caption ||
        messageContent.videoMessage?.caption ||
        '';

      // If there's no text and no image/video, ignore system messages or audio notes
      const isImage = !!messageContent.imageMessage;
      const isVideo = !!messageContent.videoMessage;
      if (!messageText.trim() && !isImage && !isVideo) {
        return null;
      }

      let groupName: string | undefined;
      if (isGroup) {
        if (groupNameCache.has(chatId)) {
          groupName = groupNameCache.get(chatId);
        } else {
          try {
            const groupMeta = await this.sock.groupMetadata(chatId);
            groupName = groupMeta.subject;
            if (groupName) groupNameCache.set(chatId, groupName);
          } catch {
            groupName = 'Group Chat';
          }
        }
      }

      const rawBotId = this.sock?.user?.id || '';
      const cleanBotNumber = rawBotId ? rawBotId.split('@')[0].split(':')[0].replace(/[^0-9]/g, '') : '';
      const mentionedJids = messageContent.extendedTextMessage?.contextInfo?.mentionedJid || [];
      
      const isDirectlyMentioned = cleanBotNumber
        ? mentionedJids.some((jid: string) => jid.includes(cleanBotNumber))
        : false;

      const nameRegex = /\b(thandi|thandiswa|balaraba)\b/i;
      const containsNameDrop = nameRegex.test(messageText);

      let pesterCount = 0;
      if (isDirectlyMentioned || containsNameDrop) {
        const now = Date.now();
        const trackKey = `${chatId}:${senderId}`;
        const record = pesterTracker.get(trackKey) || { count: 0, lastTime: now };

        if (now - record.lastTime < 60000) {
          record.count += 1;
        } else {
          record.count = 1;
        }
        record.lastTime = now;
        pesterTracker.set(trackKey, record);
        pesterCount = record.count;
      }

      let mediaBuffer: Buffer | undefined;
      let mimeType: string | undefined;

      if (isImage || isVideo) {
        try {
          mediaBuffer = (await downloadMediaMessage(msg, 'buffer', {})) as Buffer;
          mimeType = isImage ? messageContent.imageMessage?.mimetype || 'image/jpeg' : 'video/mp4';
        } catch (err) {
          logger.error({ err }, 'Failed to download media attachment.');
        }
      }

      const context: ParsedMessageContext = {
        chatId,
        isGroup,
        groupName,
        senderId,
        senderName,
        messageText,
        isDirectlyMentioned,
        containsNameDrop,
        mediaBuffer,
        mimeType,
        pesterCount,
      };

      logger.info(
        { chatId, senderName, isDirectlyMentioned, containsNameDrop, messageText },
        'Successfully ingested message context.'
      );

      return context;
    } catch (err) {
      logger.error({ err }, 'Error inside MessageIngestor processing.');
      return null;
    }
  }
}
