import { describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../../data/api/ApiClient';
import { ApiOnboardingRepository } from '../../data/api/ApiOnboardingRepository';
import { LocalOnboardingRepository } from '../../data/local/LocalOnboardingRepository';
import { OnboardingIncompleteError } from '../../data/repositories/OnboardingRepository';

function clientWithFetch(fetchImpl: typeof fetch) {
  return new ApiClient({
    baseUrl: 'https://engine.example',
    getToken: () => 'test-token',
    fetchImpl,
  });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ApiOnboardingRepository', () => {
  it('reads the frozen onboarding status shape', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, {
        completed: false,
        completedAt: null,
        skipped: true,
        skippedAt: '2026-12-31T09:00:00.000Z',
        canActivate: false,
        steps: {
          apartment: { done: true, apartmentCount: 2 },
          payment: { done: false, missing: ['iban', 'alert_phone', 'bogus'] },
          whatsapp: { done: false, status: 'pending' },
        },
      }),
    );
    const repository = new ApiOnboardingRepository(clientWithFetch(fetchImpl), true);

    await expect(repository.get()).resolves.toEqual({
      completed: false,
      completedAt: null,
      skipped: true,
      skippedAt: '2026-12-31T09:00:00.000Z',
      canActivate: false,
      steps: {
        apartment: { done: true, apartmentCount: 2 },
        payment: { done: false, missing: ['iban', 'alert_phone'] },
        whatsapp: { done: false, status: 'pending' },
      },
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://engine.example/api/onboarding',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('maps a 409 onboarding_incomplete body to the missing codes', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(409, {
        error: 'onboarding_incomplete',
        missing: ['whatsapp', 'iban'],
      }),
    );
    const repository = new ApiOnboardingRepository(clientWithFetch(fetchImpl), true);

    const error = await repository.activate().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(OnboardingIncompleteError);
    expect((error as OnboardingIncompleteError).missing).toEqual(['iban', 'whatsapp']);
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://engine.example/api/onboarding/activate',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('defaults skipped to false when the payload omits it', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, { completed: false }));
    const repository = new ApiOnboardingRepository(clientWithFetch(fetchImpl), true);

    await expect(repository.get()).resolves.toMatchObject({
      skipped: false,
      skippedAt: null,
    });
  });

  it('posts the owner skip to the frozen skip path', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, {
        completed: false,
        completedAt: null,
        skipped: true,
        skippedAt: '2026-12-31T09:00:00.000Z',
        canActivate: false,
        steps: {
          apartment: { done: true, apartmentCount: 1 },
          payment: { done: false, missing: ['iban'] },
          whatsapp: { done: false, status: 'disconnected' },
        },
      }),
    );
    const repository = new ApiOnboardingRepository(clientWithFetch(fetchImpl), true);

    await expect(repository.skip()).resolves.toMatchObject({
      completed: false,
      skipped: true,
      skippedAt: '2026-12-31T09:00:00.000Z',
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://engine.example/api/onboarding/skip',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('rejects skip for reception without a network call', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, {}));
    const repository = new ApiOnboardingRepository(clientWithFetch(fetchImpl), false);

    await expect(repository.skip()).rejects.toMatchObject({ status: 403 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('rejects activation for reception without a network call', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, {}));
    const repository = new ApiOnboardingRepository(clientWithFetch(fetchImpl), false);

    await expect(repository.activate()).rejects.toMatchObject({ status: 403 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('LocalOnboardingRepository', () => {
  it('always reports completed so local dev and tests bypass the gate', async () => {
    const repository = new LocalOnboardingRepository();
    await expect(repository.get()).resolves.toMatchObject({ completed: true });
    await expect(repository.activate()).resolves.toMatchObject({ completed: true });
    await expect(repository.skip()).resolves.toMatchObject({ completed: true, skipped: false });
  });
});
