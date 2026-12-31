import type {
  OnboardingRepository,
  OnboardingStatus,
} from '../repositories/OnboardingRepository';

/**
 * Local seed/demo stub: onboarding is always complete so offline demos and
 * injected-repository tests go straight to the dashboard. The production
 * gate reads the real status from the engine API instead.
 */
const LOCAL_COMPLETED_STATUS: OnboardingStatus = {
  completed: true,
  completedAt: null,
  skipped: false,
  skippedAt: null,
  canActivate: true,
  steps: {
    apartment: { done: true, apartmentCount: 0 },
    payment: { done: true, missing: [] },
    whatsapp: { done: true, status: 'connected' },
  },
};

export class LocalOnboardingRepository implements OnboardingRepository {
  async get(): Promise<OnboardingStatus> {
    return structuredClone(LOCAL_COMPLETED_STATUS);
  }

  async activate(): Promise<OnboardingStatus> {
    return structuredClone(LOCAL_COMPLETED_STATUS);
  }

  async skip(): Promise<OnboardingStatus> {
    return structuredClone(LOCAL_COMPLETED_STATUS);
  }
}
