import { WASocket, WAMessage, downloadMediaMessage } from '@whiskeysockets/baileys';
import pino from 'pino';

const logger = pino({ name: 'message-ingestor' });

export interface ParsedMessageContext {
  chatId: string;
  isGroup: boolean;
  groupName?: string;
  senderId: string; // "27821234567@s.whatsapp.net"
  senderName: string; // Push Name (e.g. "Kev", "Zoe")
  messageText: string;
  isDirectlyMentioned: boolean;
  containsNameDrop: boolean;
  mediaBuffer?: Buffer;
  mimeType?: string;
  pesterCount: number;
}

// In-memory counter for rapid tagging / pestering detection
const pesterTracker = new Map<string, { count: number; lastTime: number }>();

export class MessageIngestor {
  constructor(private sock: WASocket) {}

  async processIncomingMessage(msg: WAMessage): Promise<ParsedMessageContext | null> {
    // 1. Ignore messages sent by Thandi herself
    if (msg.key.fromMe) return null;

    const chatId = msg.key.remoteJid;
    if (!chatId || chatId.endsWith('@status')) return null;

    const isGroup = chatId.endsWith('@gus') || chatId.endsWith('@g.us');
    const senderId = isGroup ? msg.key.participant || '' : chatId;
    
    // Resolve clean human pushName instead of raw numeric ID
    const senderName = msg.pushName || 'Unknown Contact';

    let messageText =
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text ||
      msg.message?.imageMessage?.caption ||
      msg.message?.videoMessage?.caption ||
      '';

    // Group Context Extraction
    let groupName: string | undefined;
    if (isGroup) {
      try {
        const groupMeta = await this.sock.groupMetadata(chatId);
        groupName = groupMeta.subject;
      } catch {
        groupName = 'Group Chat';
      }
    }

    // Mention & Name Drop Detection
    const botNumber = this.sock.user?.id.split(':')[0] || '';
    const mentionedJids = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const isDirectlyMentioned = mentionedJids.some((jid) => jid.includes(botNumber));

    const nameRegex = /\b(thandi|thandiswa|balaraba)\b/i;
    const containsNameDrop = nameRegex.test(messageText);

    // Track Pestering / Spam Tagging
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

    // Download Media (Image/Video) if present
    let mediaBuffer: Buffer | undefined;
    let mimeType: string | undefined;

    const isImage = !!msg.message?.imageMessage;
    const isVideo = !!msg.message?.videoMessage;

    if (isImage || isVideo) {
      try {
        mediaBuffer = (await downloadMediaMessage(msg, 'buffer', {})) as Buffer;
        mimeType = isImage ? msg.message?.imageMessage?.mimetype || 'image/jpeg' : 'video/mp4';
      } catch (err) {
        logger.error({ err }, 'Failed to download media attachment.');
      }
    }

    return {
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
  }
      }
