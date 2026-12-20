import type { BotMessage, BotMessageKey } from '../types';

export interface BotMessagesRepository {
  list(): Promise<BotMessage[]>;
  update(key: BotMessageKey, template: string): Promise<void>;
  reset(key: BotMessageKey): Promise<void>;
}
