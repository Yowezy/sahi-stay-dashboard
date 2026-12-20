import type { SubscriptionRepository } from '../repositories/SubscriptionRepository';
import type { Subscription } from '../types';
import type { LocalDatabase } from './LocalDatabase';

export class LocalSubscriptionRepository implements SubscriptionRepository {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  async get(): Promise<Subscription> {
    return this.db.read((snapshot) => snapshot.subscription);
  }
}
