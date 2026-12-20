import type { Booking } from './types';

/** Thrown when the data source cannot perform a write the engine has not exposed yet. */
export class FeatureUnavailableError extends Error {
  readonly code = 'FEATURE_UNAVAILABLE';
  readonly messageAr: string;

  constructor(messageAr = 'التعديل من اللوحة يُفعّل قريباً') {
    super(messageAr);
    this.name = 'FeatureUnavailableError';
    this.messageAr = messageAr;
  }
}

/** Thrown when a new booking overlaps an active booking for the same apartment. */
export class BookingConflictError extends Error {
  readonly code = 'BOOKING_CONFLICT';
  readonly conflict: Booking;

  constructor(conflict: Booking) {
    super('Booking conflict');
    this.name = 'BookingConflictError';
    this.conflict = conflict;
  }
}

export class RecordNotFoundError extends Error {
  readonly code = 'NOT_FOUND';
  readonly entity: string;

  constructor(entity: string) {
    super(`${entity} not found`);
    this.name = 'RecordNotFoundError';
    this.entity = entity;
  }
}

/** Thrown when an apartment or coordinator still has upcoming active bookings. */
export class RecordInUseError extends Error {
  readonly code = 'RECORD_IN_USE';
  readonly recordType: 'apartment' | 'coordinator';
  readonly upcomingCount: number;

  constructor(recordType: 'apartment' | 'coordinator', upcomingCount: number) {
    super(`${recordType} has upcoming bookings`);
    this.name = 'RecordInUseError';
    this.recordType = recordType;
    this.upcomingCount = upcomingCount;
  }
}

export class InvalidReferenceError extends Error {
  readonly code = 'INVALID_REFERENCE';
  readonly field: string;

  constructor(field: string) {
    super(`Invalid reference: ${field}`);
    this.name = 'InvalidReferenceError';
    this.field = field;
  }
}
