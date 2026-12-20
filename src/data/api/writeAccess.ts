import { ApiError } from './errors';

/** Writes are owner-only; reception gets a calm forbidden error without any network call. */
export function assertOwnerWrite(canWrite: boolean): void {
  if (!canWrite) throw new ApiError(403, 'forbidden');
}
