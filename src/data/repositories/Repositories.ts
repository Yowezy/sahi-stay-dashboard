import type { ApartmentRepository } from './ApartmentRepository';
import type { BookingRepository } from './BookingRepository';
import type { BotMessagesRepository } from './BotMessagesRepository';
import type { CoordinatorRepository } from './CoordinatorRepository';
import type { OnboardingRepository } from './OnboardingRepository';
import type { SettingsRepository } from './SettingsRepository';
import type { SubscriptionRepository } from './SubscriptionRepository';
import type { WhatsAppRepository } from './WhatsAppRepository';
import type { RepositoryCapabilities } from '../types';

export type RepositorySource = 'local' | 'api';

/** One repository per dashboard module; swap local implementations for API clients later. */
export interface Repositories {
  readonly source: RepositorySource;
  readonly capabilities: RepositoryCapabilities;
  apartments: ApartmentRepository;
  bookings: BookingRepository;
  botMessages: BotMessagesRepository;
  coordinators: CoordinatorRepository;
  onboarding: OnboardingRepository;
  settings: SettingsRepository;
  subscription: SubscriptionRepository;
  whatsapp: WhatsAppRepository;
}
