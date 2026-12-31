/**
 * Frozen core contract for S88 onboarding (pre-dashboard setup gate).
 *
 * GET  /api/onboarding          -> OnboardingStatus
 * POST /api/onboarding/activate -> OnboardingStatus
 *                                  or 409 { error: "onboarding_incomplete", missing: [...] }
 * POST /api/onboarding/skip     -> OnboardingStatus (owner-only; saved data is preserved)
 */
export type OnboardingMissingCode =
  | 'apartment'
  | 'bank_name'
  | 'account_name'
  | 'iban'
  | 'alert_phone'
  | 'whatsapp';

export const ONBOARDING_MISSING_CODES: readonly OnboardingMissingCode[] = [
  'apartment',
  'bank_name',
  'account_name',
  'iban',
  'alert_phone',
  'whatsapp',
];

export interface OnboardingStatus {
  completed: boolean;
  completedAt: string | null;
  /** Owner chose to enter the dashboard before finishing; setup stays incomplete. */
  skipped: boolean;
  skippedAt: string | null;
  canActivate: boolean;
  steps: {
    apartment: { done: boolean; apartmentCount: number };
    payment: { done: boolean; missing: OnboardingMissingCode[] };
    whatsapp: { done: boolean; status: string };
  };
}

/** Thrown when activation is rejected because setup steps are still missing. */
export class OnboardingIncompleteError extends Error {
  readonly code = 'onboarding_incomplete';
  readonly missing: OnboardingMissingCode[];

  constructor(missing: OnboardingMissingCode[]) {
    super('onboarding_incomplete');
    this.name = 'OnboardingIncompleteError';
    this.missing = missing;
  }
}

export function isOnboardingIncompleteError(
  error: unknown,
): error is OnboardingIncompleteError {
  return error instanceof OnboardingIncompleteError;
}

/** Keeps only the frozen missing codes, in contract order, without duplicates. */
export function normalizeOnboardingMissing(value: unknown): OnboardingMissingCode[] {
  if (!Array.isArray(value)) return [];
  const present = new Set(value.filter((item): item is string => typeof item === 'string'));
  return ONBOARDING_MISSING_CODES.filter((code) => present.has(code));
}

export interface OnboardingRepository {
  get(): Promise<OnboardingStatus>;
  /** Owner-only; rejects with OnboardingIncompleteError on a 409. */
  activate(): Promise<OnboardingStatus>;
  /** Owner-only; records the skip server-side without discarding saved setup data. */
  skip(): Promise<OnboardingStatus>;
}
