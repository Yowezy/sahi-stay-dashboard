import type { BotMessagesRepository } from '../repositories/BotMessagesRepository';
import type { BotMessage, BotMessageKey } from '../types';
import type { ApiClient } from './ApiClient';
import type { ApiBotMessage } from './types';
import { assertOwnerWrite } from './writeAccess';

function mapApiBotMessage(dto: ApiBotMessage): BotMessage {
  return {
    key: dto.key as BotMessageKey,
    label: dto.label,
    defaultTemplate: dto.defaultTemplate,
    template: dto.template,
    isModified: Boolean(dto.isModified),
    variables: Array.isArray(dto.variables) ? [...dto.variables] : [],
    requiredVariables: Array.isArray(dto.requiredVariables)
      ? [...dto.requiredVariables]
      : [],
    updatedBy: dto.updatedBy ?? null,
    updatedAt: dto.updatedAt ?? null,
  };
}

function botMessagePath(key: BotMessageKey): string {
  return `/api/bot-messages/${encodeURIComponent(key)}`;
}

export class ApiBotMessagesRepository implements BotMessagesRepository {
  private readonly client: ApiClient;
  private readonly canWrite: boolean;

  constructor(client: ApiClient, canWrite: boolean) {
    this.client = client;
    this.canWrite = canWrite;
  }

  async list(): Promise<BotMessage[]> {
    const dtos = await this.client.get<ApiBotMessage[]>('/api/bot-messages');
    return (Array.isArray(dtos) ? dtos : []).map(mapApiBotMessage);
  }

  async update(key: BotMessageKey, template: string): Promise<void> {
    assertOwnerWrite(this.canWrite);
    await this.client.put<unknown>(botMessagePath(key), { template });
  }

  async reset(key: BotMessageKey): Promise<void> {
    assertOwnerWrite(this.canWrite);
    await this.client.delete<unknown>(botMessagePath(key));
  }
}
