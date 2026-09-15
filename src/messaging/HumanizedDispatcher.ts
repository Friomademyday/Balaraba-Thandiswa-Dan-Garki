import { WASocket } from '@whiskeysockets/baileys';
import pino from 'pino';

const logger = pino({ name: 'humanized-dispatcher' });

export class HumanizedDispatcher {
  constructor(private sock: WASocket) {}

  /**
   * Dispatches text response with dynamic typing status and realistic bursts.
   */
  async sendHumanizedResponse(chatId: string, rawText: string, delayMs: number): Promise<void> {
    const segments = this.splitIntoNaturalSegments(rawText);

    // 1. Initial delay before starting to type (Reading time)
    await this.sleep(Math.min(delayMs, 3000));

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];

      // Turn typing indicator ON
      await this.sock.sendPresenceUpdate('composing', chatId);

      // Simulate typing duration based on character count
      const typingTime = Math.max(1000, Math.min(segment.length * 45, 4500));
      
      // Flick typing indicator ON and OFF mid-sentence for realistic effect on longer texts
      if (typingTime > 2500) {
        await this.sleep(typingTime / 2);
        await this.sock.sendPresenceUpdate('paused', chatId);
        await this.sleep(400);
        await this.sock.sendPresenceUpdate('composing', chatId);
        await this.sleep(typingTime / 2);
      } else {
        await this.sleep(typingTime);
      }

      // Turn typing indicator OFF right before sending
      await this.sock.sendPresenceUpdate('paused', chatId);

      // Send the text segment
      await this.sock.sendMessage(chatId, { text: segment });
      logger.info({ chatId, segment }, 'Sent response segment.');

      // Pause between split messages
      if (i < segments.length - 1) {
        await this.sleep(1200 + Math.random() * 800);
      }
    }
  }

  /**
   * Splits text into short natural WhatsApp message bursts.
   */
  private splitIntoNaturalSegments(text: string): string[] {
    // Split on double line breaks, bullet points, or strong punctuation (e.g. "? ", "! ")
    const rawParts = text.split(/(?<=[.!?])\s+|\n\n/);
    const result: string[] = [];

    let current = '';
    for (const part of rawParts) {
      if ((current + ' ' + part).trim().length <= 140) {
        current = current ? `${current} ${part}` : part;
      } else {
        if (current) result.push(current.trim());
        current = part;
      }
    }
    if (current) result.push(current.trim());

    return result.length > 0 ? result : [text];
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
