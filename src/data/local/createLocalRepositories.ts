import type { Repositories } from '../repositories/Repositories';
import { LocalApartmentRepository } from './LocalApartmentRepository';
import { LocalBookingRepository } from './LocalBookingRepository';
import { LocalBotMessagesRepository } from './LocalBotMessagesRepository';
import { LocalCoordinatorRepository } from './LocalCoordinatorRepository';
import { LocalOnboardingRepository } from './LocalOnboardingRepository';
import { LocalDatabase, type LocalDatabaseOptions } from './LocalDatabase';
import { LocalSettingsRepository } from './LocalSettingsRepository';
import { LocalSubscriptionRepository } from './LocalSubscriptionRepository';
import { LocalWhatsAppRepository } from './LocalWhatsAppRepository';

export type LocalRepositoriesOptions = LocalDatabaseOptions;

/**
 * Local seed-backed data layer for offline demos and tests.
 * The production app wires the API repositories instead; this is only used
 * behind the explicit VITE_USE_LOCAL_DATA=true dev flag or explicit injection.
 */
export function createLocalRepositories(options: LocalRepositoriesOptions = {}): Repositories {
  const db = new LocalDatabase(options);
  return {
    source: 'local',
    capabilities: {
      editApartments: true,
      editCoordinators: true,
      editSettings: true,
      updateBookingStatus: true,
      manageWhatsApp: true,
      manageWhatsAppLinking: true,
      manageMembers: false,
    },
    apartments: new LocalApartmentRepository(db),
    bookings: new LocalBookingRepository(db),
    botMessages: new LocalBotMessagesRepository(db),
    coordinators: new LocalCoordinatorRepository(db),
    onboarding: new LocalOnboardingRepository(),
    settings: new LocalSettingsRepository(db),
    subscription: new LocalSubscriptionRepository(db),
    whatsapp: new LocalWhatsAppRepository(db),
  };
}
