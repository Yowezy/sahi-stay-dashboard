import { createDefaultBotMessages } from '../botMessages';
import type { BotMessagesRepository } from '../repositories/BotMessagesRepository';
import type { BotMessage, BotMessageKey } from '../types';
import { ApiError } from '../api/errors';
import {
  extractTemplateVariables,
  MAX_BOT_TEMPLATE_LENGTH,
  missingRequiredVariables,
  normalizeVariableName,
  variableToken,
} from '../../shared/botMessages';
import type { LocalDatabase } from './LocalDatabase';

function currentMessages(messages: BotMessage[] | undefined): BotMessage[] {
  return messages && messages.length > 0 ? messages : createDefaultBotMessages();
}

function validateLocalTemplate(message: BotMessage, template: string): void {
  if (!template.trim()) throw new ApiError(400, 'empty_template');
  if (template.length > MAX_BOT_TEMPLATE_LENGTH) throw new ApiError(400, 'template_too_long');

  const allowed = new Set(message.variables.map(normalizeVariableName));
  for (const name of extractTemplateVariables(template)) {
    if (!allowed.has(name) && name !== 'رابط_الموقع') {
      throw new ApiError(400, 'unknown_variable');
    }
  }
  if (missingRequiredVariables(template, message.requiredVariables).length > 0) {
    throw new ApiError(400, 'required_variable_missing');
  }
  const withoutAllowedLinkVariable = template.replaceAll(variableToken('رابط_الموقع'), '');
  if (/(https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|sa|gl|me)(?:\/|\b))/i.test(withoutAllowedLinkVariable)) {
    throw new ApiError(400, 'links_not_allowed');
  }
}

export class LocalBotMessagesRepository implements BotMessagesRepository {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  async list(): Promise<BotMessage[]> {
    return this.db.read((snapshot) => currentMessages(snapshot.botMessages));
  }

  async update(key: BotMessageKey, template: string): Promise<void> {
    this.db.mutate((draft) => {
      const messages = currentMessages(draft.botMessages);
      const target = messages.find((message) => message.key === key);
      if (!target) throw new ApiError(404, 'not_found');
      validateLocalTemplate(target, template);
      target.template = template;
      target.isModified = template !== target.defaultTemplate;
      target.updatedBy = target.isModified ? 'owner' : null;
      target.updatedAt = target.isModified ? this.db.nowIso() : null;
      draft.botMessages = messages;
    });
  }

  async reset(key: BotMessageKey): Promise<void> {
    this.db.mutate((draft) => {
      const messages = currentMessages(draft.botMessages);
      const target = messages.find((message) => message.key === key);
      if (!target) throw new ApiError(404, 'not_found');
      target.template = target.defaultTemplate;
      target.isModified = false;
      target.updatedBy = null;
      target.updatedAt = null;
      draft.botMessages = messages;
    });
  }
}
