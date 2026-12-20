import type { StaySettings, StaySettingsUpdate } from '../types';

export interface SettingsRepository {
  get(): Promise<StaySettings>;
  update(input: StaySettingsUpdate): Promise<StaySettings>;
}
