import { env } from './config/env.js';
import { connectDatabase } from './database/connection.js';
import { WhatsAppClient } from './messaging/WhatsAppClient.js';
import { HumanizedDispatcher } from './messaging/HumanizedDispatcher.js';
import { ScheduleCron } from './messaging/ScheduleCron.js';
import { StateEngine } from './consciousness/StateEngine.js';
import { FamiliarityEngine } from './consciousness/FamiliarityEngine.js';
import { DecisionEngine } from './consciousness/DecisionEngine.js';
import { ExtractionEngine } from './consciousness/ExtractionEngine.js';
import { ContextBuilder } from './llm/ContextBuilder.js';
import { GeminiClient } from './llm/GeminiClient.js';
import { UserRepository } from './database/repositories/UserRepository.js';
import { MemoryRepository } from './database/repositories/MemoryRepository.js';
import { ChatHistory } from './database/models/ChatHistory.js';
import pino from 'pino';

const logger = pino({ name: 'main-orchestrator', level: env.LOG_LEVEL });

async function bootstrap() {
  logger.info('Starting Thandi Virtual Consciousness Engine...');

  // 1. Connect to MongoDB
  await connectDatabase(env.MONGODB_URI);

  // 2. Initialize Repositories and Engines
  const userRepo = new UserRepository();
  const memoryRepo = new MemoryRepository();
  const stateEngine = new StateEngine();
  const familiarityEngine = new FamiliarityEngine();
  const decisionEngine = new DecisionEngine();
  const extractionEngine = new ExtractionEngine(env.GEMINI_API_KEY);
  const contextBuilder = new ContextBuilder();
  const geminiClient = new GeminiClient();

  // 3. Initialize WhatsApp Client
  const waClient = new WhatsAppClient();
  await waClient.initialize();

  const dispatcher = new HumanizedDispatcher(waClient.sock);
  const cron = new ScheduleCron(dispatcher);
  cron.startCronTasks();

  // 4. Register WhatsApp Event Processing Loop
  waClient.sock.ev.on('messages.upsert', async (m) => {
    if (m.type !== 'notify') return;

    for (const msg of m.messages) {
      try {
        // Step A: Parse Incoming Message & Identity
        const msgContext = await waClient['messageIngestor'].processIncomingMessage(msg);
        if (!msgContext || !msgContext.messageText) continue;

        logger.info(
          { sender: msgContext.senderName, chat: msgContext.chatId },
          'Processing incoming message event...'
        );

        // Step B: Fetch or Create Sender Profile & State
        const user = await userRepo.getOrCreateUser(
          msgContext.senderId,
          msgContext.senderName,
          msgContext.groupName || 'Direct Message'
        );

        const globalState = await stateEngine.getState();

        // Step C: Autonomous Decision Check (Reply, Ignore, or Drop)
        const decision = decisionEngine.evaluate(
          !msgContext.isGroup,
          msgContext.isDirectlyMentioned,
          msgContext.containsNameDrop,
          user,
          globalState,
          msgContext.messageText
        );

        if (!decision.shouldReply) {
          logger.info({ reason: decision.reason }, 'Thandi chose not to respond.');
          continue;
        }

        // Step D: Retrieve Memories & Recent Chat Buffer
        const memoriesFormatted = await memoryRepo.getFormattedUserContext(msgContext.senderId);
        const toneGuidance = familiarityEngine.getToneGuidance(user);

        // Fetch recent chat history from MongoDB
        let chatHistory = await ChatHistory.findOne({ chatId: msgContext.chatId });
        const historyText = chatHistory
          ? chatHistory.messages
              .slice(-10)
              .map((m) => `${m.senderName}: ${m.messageText}`)
              .join('\n')
          : 'No previous history.';

        // Step E: Build Context Payload & Call Gemini LLM Engine
        const payload = contextBuilder.buildPayload(
          user,
          globalState,
          msgContext,
          memoriesFormatted,
          historyText,
          toneGuidance
        );

        const generatedResponse = await geminiClient.generateConsciousResponse(
          payload.systemInstruction,
          payload.userPrompt,
          msgContext.mediaBuffer,
          msgContext.mimeType
        );

        if (!generatedResponse.trim()) continue;

        // Step F: Dispatch Output via Humanized Dispatcher (Typing delay + split messages)
        await dispatcher.sendHumanizedResponse(
          msgContext.chatId,
          generatedResponse,
          decision.delayMs
        );

        // Step G: Save Messages to Chat History Buffer
        if (!chatHistory) {
          chatHistory = new ChatHistory({ chatId: msgContext.chatId, isGroup: msgContext.isGroup, messages: [] });
        }
        chatHistory.messages.push(
          {
            senderId: msgContext.senderId,
            senderName: msgContext.senderName,
            messageText: msgContext.messageText,
            isThandi: false,
            timestamp: new Date(),
          },
          {
            senderId: waClient.sock.user?.id || 'thandi',
            senderName: 'Thandi',
            messageText: generatedResponse,
            isThandi: true,
            timestamp: new Date(),
          }
        );
        chatHistory.lastActivity = new Date();
        await chatHistory.save();

        // Step H: Asynchronous Background Fact Extraction (No latency impact)
        extractionEngine
          .extractAndStoreFacts(msgContext.senderId, msgContext.senderName, msgContext.messageText)
          .catch((err) => logger.error({ err }, 'Background extraction error.'));

      } catch (error) {
        logger.error({ error }, 'Error in main message processing orchestrator loop.');
      }
    }
  });

  logger.info('Thandi core orchestrator is fully active and listening.');
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Fatal startup crash in bootstrap.');
  process.exit(1);
});
