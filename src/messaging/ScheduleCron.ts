import { StateEngine } from '../consciousness/StateEngine.js';
import { HumanizedDispatcher } from './HumanizedDispatcher.js';
import pino from 'pino';

const logger = pino({ name: 'schedule-cron' });

export class ScheduleCron {
  private stateEngine = new StateEngine();

  constructor(private dispatcher: HumanizedDispatcher) {}

  startCronTasks(): void {
    logger.info('Initializing background cron schedules...');

    setInterval(async () => {
      try {
        await this.stateEngine.getState();
      } catch (err) {
        logger.error({ err }, 'Error running state update cron.');
      }
    }, 15 * 60 * 1000);
  }

  public getDispatcher(): HumanizedDispatcher {
    return this.dispatcher;
  }
}
