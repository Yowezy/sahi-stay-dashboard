import type { Subscription } from '../types';

export interface SubscriptionRepository {
  get(): Promise<Subscription>;
}
