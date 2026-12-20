import { FeatureUnavailableError } from '../errors';
import type { WhatsAppRepository } from '../repositories/WhatsAppRepository';
import type { WhatsAppConnection, WhatsAppConnectionStatus } from '../types';
import type { ApiClient } from './ApiClient';
import { mapApiWhatsAppConnection } from './mappers';
import type { ApiWhatsAppConnection } from './types';

export class ApiWhatsAppRepository implements WhatsAppRepository {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async get(): Promise<WhatsAppConnection> {
    const dto = await this.client.get<ApiWhatsAppConnection>('/api/whatsapp/connection');
    return mapApiWhatsAppConnection(dto);
  }

  async refreshPairing(): Promise<WhatsAppConnection> {
    const dto = await this.client.post<ApiWhatsAppConnection>('/api/whatsapp/pairing');
    return mapApiWhatsAppConnection(dto);
  }

  async setStatus(_status: WhatsAppConnectionStatus): Promise<WhatsAppConnection> {
    throw new FeatureUnavailableError('تغيير حالة اتصال واتساب من اللوحة غير متاح');
  }
}
