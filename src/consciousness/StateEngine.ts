import { State, MoodType, ActivityType, IState } from '../database/models/State.js';

export class StateEngine {
  /**
   * Fetches current state or initializes global state if non-existent.
   */
  async getState(): Promise<IState> {
    let state = await State.findOne({ key: 'thandi_global_state' });
    if (!state) {
      state = await State.create({
        key: 'thandi_global_state',
        mood: 'Chill',
        energyLevel: 80,
        currentActivity: 'Chilling',
      });
    }
    return this.applyCircadianUpdate(state);
  }

  /**
   * Calculates circadian activity and energy based on time of day (SAST / South Africa).
   */
  private async applyCircadianUpdate(state: IState): Promise<IState> {
    const hour = new Date().getHours(); // Local server/SAST time
    let expectedActivity: ActivityType = 'Chilling';
    let baseEnergy = 80;

    if (hour >= 2 && hour < 7) {
      expectedActivity = 'Sleeping';
      baseEnergy = 15;
    } else if (hour >= 8 && hour < 14) {
      expectedActivity = 'Lectures';
      baseEnergy = 60;
    } else if (hour >= 14 && hour < 17) {
      expectedActivity = 'Clinicals';
      baseEnergy = 45;
    } else if (hour >= 17 && hour < 22) {
      expectedActivity = 'Studying';
      baseEnergy = 75;
    } else if (hour >= 22 || hour < 2) {
      expectedActivity = 'Out with Zoe';
      baseEnergy = 90;
    }

    if (state.currentActivity !== expectedActivity) {
      state.currentActivity = expectedActivity;
      state.energyLevel = baseEnergy;
      await state.save();
    }

    return state;
  }

  /**
   * Updates mood dynamically upon interaction or external triggers.
   */
  async setMood(newMood: MoodType, reason: string): Promise<IState> {
    const state = await this.getState();
    state.mood = newMood;
    state.lastMoodChangeReason = reason;
    return await state.save();
  }

  /**
   * Adjusts energy levels based on interaction density.
   */
  async adjustEnergy(delta: number): Promise<IState> {
    const state = await this.getState();
    state.energyLevel = Math.max(0, Math.min(100, state.energyLevel + delta));
    return await state.save();
  }
  }
