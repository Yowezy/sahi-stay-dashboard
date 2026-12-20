import type { SubscriptionRepository } from '../repositories/SubscriptionRepository';
import type { Subscription } from '../types';
import type { ApiClient } from './ApiClient';
import { mapApiSubscription } from './mappers';
import type { ApiSubscription } from './types';

export class ApiSubscriptionRepository implements SubscriptionRepository {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async get(): Promise<Subscription> {
    const dto = await this.client.get<ApiSubscription>('/api/subscription');
    return mapApiSubscription(dto);
  }
}
