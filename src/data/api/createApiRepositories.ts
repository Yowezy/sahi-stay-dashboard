import type { Repositories } from '../repositories/Repositories';
import type { ApiClient } from './ApiClient';
import { ApiApartmentRepository } from './ApiApartmentRepository';
import { ApiBookingRepository } from './ApiBookingRepository';
import { ApiBotMessagesRepository } from './ApiBotMessagesRepository';
import { ApiCoordinatorRepository } from './ApiCoordinatorRepository';
import { ApiOnboardingRepository } from './ApiOnboardingRepository';
import { ApiSettingsRepository } from './ApiSettingsRepository';
import { ApiSubscriptionRepository } from './ApiSubscriptionRepository';
import { ApiWhatsAppRepository } from './ApiWhatsAppRepository';
import type { ApiRole } from './types';

export interface ApiRepositoriesOptions {
  /** Writes for apartments/coordinators/settings/bookings are owner-only per the engine contract. */
  role?: ApiRole;
}

/** Production wiring against the SAHI STAY engine API. */
export function createApiRepositories(
  client: ApiClient,
  options: ApiRepositoriesOptions = {},
): Repositories {
  const canWrite = options.role === 'owner';
  return {
    source: 'api',
    capabilities: {
      editApartments: canWrite,
      editCoordinators: canWrite,
      editSettings: canWrite,
      updateBookingStatus: canWrite,
      manageWhatsApp: false,
      manageWhatsAppLinking: canWrite,
      manageMembers: canWrite,
    },
    apartments: new ApiApartmentRepository(client, canWrite),
    bookings: new ApiBookingRepository(client, canWrite),
    botMessages: new ApiBotMessagesRepository(client, canWrite),
    coordinators: new ApiCoordinatorRepository(client, canWrite),
    onboarding: new ApiOnboardingRepository(client, canWrite),
    settings: new ApiSettingsRepository(client, canWrite),
    subscription: new ApiSubscriptionRepository(client),
    whatsapp: new ApiWhatsAppRepository(client, canWrite),
  };
}
