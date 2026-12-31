import {
  normalizeOnboardingMissing,
  OnboardingIncompleteError,
  type OnboardingRepository,
  type OnboardingStatus,
} from '../repositories/OnboardingRepository';
import type { ApiClient } from './ApiClient';
import { ApiError } from './errors';
import { assertOwnerWrite } from './writeAccess';

const ONBOARDING_PATH = '/api/onboarding';
const ONBOARDING_ACTIVATE_PATH = '/api/onboarding/activate';
const ONBOARDING_SKIP_PATH = '/api/onboarding/skip';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Maps the frozen onboarding payload defensively: unknown or malformed fields
 * fall back to "not done" so the gate never opens on a shape it cannot read.
 */
export function mapApiOnboardingStatus(payload: unknown): OnboardingStatus {
  const root = isRecord(payload) ? payload : {};
  const steps = isRecord(root.steps) ? root.steps : {};
  const apartment = isRecord(steps.apartment) ? steps.apartment : {};
  const payment = isRecord(steps.payment) ? steps.payment : {};
  const whatsapp = isRecord(steps.whatsapp) ? steps.whatsapp : {};
  const apartmentCount =
    typeof apartment.apartmentCount === 'number' && Number.isFinite(apartment.apartmentCount)
      ? Math.max(0, Math.trunc(apartment.apartmentCount))
      : 0;
  return {
    completed: root.completed === true,
    completedAt: typeof root.completedAt === 'string' ? root.completedAt : null,
    skipped: root.skipped === true,
    skippedAt: typeof root.skippedAt === 'string' ? root.skippedAt : null,
    canActivate: root.canActivate === true,
    steps: {
      apartment: { done: apartment.done === true, apartmentCount },
      payment: {
        done: payment.done === true,
        missing: normalizeOnboardingMissing(payment.missing),
      },
      whatsapp: {
        done: whatsapp.done === true,
        status: typeof whatsapp.status === 'string' ? whatsapp.status : 'unknown',
      },
    },
  };
}

export class ApiOnboardingRepository implements OnboardingRepository {
  private readonly client: ApiClient;
  private readonly canWrite: boolean;

  constructor(client: ApiClient, canWrite = false) {
    this.client = client;
    this.canWrite = canWrite;
  }

  async get(): Promise<OnboardingStatus> {
    const payload = await this.client.get<unknown>(ONBOARDING_PATH);
    return mapApiOnboardingStatus(payload);
  }

  async activate(): Promise<OnboardingStatus> {
    assertOwnerWrite(this.canWrite);
    try {
      const payload = await this.client.post<unknown>(ONBOARDING_ACTIVATE_PATH);
      return mapApiOnboardingStatus(payload);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 409 &&
        error.code === 'onboarding_incomplete'
      ) {
        const details = isRecord(error.details) ? error.details : {};
        throw new OnboardingIncompleteError(normalizeOnboardingMissing(details.missing));
      }
      throw error;
    }
  }

  async skip(): Promise<OnboardingStatus> {
    assertOwnerWrite(this.canWrite);
    const payload = await this.client.post<unknown>(ONBOARDING_SKIP_PATH);
    return mapApiOnboardingStatus(payload);
  }
}
