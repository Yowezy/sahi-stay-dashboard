import type { SettingsRepository } from '../repositories/SettingsRepository';
import type { StaySettings, StaySettingsUpdate } from '../types';
import type { ApiClient } from './ApiClient';
import { mapApiStay, toApiStayBody } from './mappers';
import type { ApiStay } from './types';
import { assertOwnerWrite } from './writeAccess';

export class ApiSettingsRepository implements SettingsRepository {
  private readonly client: ApiClient;
  private readonly canWrite: boolean;

  constructor(client: ApiClient, canWrite: boolean) {
    this.client = client;
    this.canWrite = canWrite;
  }

  async get(): Promise<StaySettings> {
    const dto = await this.client.get<ApiStay>('/api/stay');
    return mapApiStay(dto);
  }

  async update(input: StaySettingsUpdate): Promise<StaySettings> {
    assertOwnerWrite(this.canWrite);
    // ownerPhone and WhatsApp fields are read-only and never included in the PUT body.
    const dto = await this.client.put<ApiStay>('/api/stay', toApiStayBody(input));
    return mapApiStay(dto);
  }
}
