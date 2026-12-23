import { describe, expect, it } from 'vitest';
import {
  coordinatePinUrl,
  containsLink,
  isValidCoordinatePair,
  isValidIban,
  normalizeIban,
  samePhoneNumber,
  isValidGoogleMapsUrl,
  isValidLocationUrl,
  isValidPhoneNumber,
  isValidTimeOfDay,
} from './validation';

describe('shared validation', () => {
  it('accepts Saudi and international phone formats', () => {
    expect(isValidPhoneNumber('0551234567')).toBe(true);
    expect(isValidPhoneNumber('+966 55 123 4567')).toBe(true);
    expect(isValidPhoneNumber('+1 (555) 650-6238')).toBe(true);
    expect(isValidPhoneNumber('12345')).toBe(false);
    expect(isValidPhoneNumber('055-abc-1234')).toBe(false);
  });

  it('accepts only Google Maps links', () => {
    expect(isValidGoogleMapsUrl('https://maps.google.com/?q=riyadh')).toBe(true);
    expect(isValidGoogleMapsUrl('https://www.google.com/maps/search/?api=1&query=xyz')).toBe(true);
    expect(isValidGoogleMapsUrl('https://maps.app.goo.gl/abc123')).toBe(true);
    expect(isValidGoogleMapsUrl('http://maps.google.com/?q=riyadh')).toBe(false);
    expect(isValidGoogleMapsUrl('https://example.com/maps')).toBe(false);
    expect(isValidGoogleMapsUrl('not a url')).toBe(false);
  });

  it('accepts Google location links for apartments', () => {
    expect(isValidLocationUrl('https://maps.google.com/?q=yasmin')).toBe(true);
    expect(isValidLocationUrl('https://maps.app.goo.gl/abc123')).toBe(true);
    expect(isValidLocationUrl('https://youtube.com/watch?v=1')).toBe(false);
    expect(isValidLocationUrl('maps.google.com/?q=yasmin')).toBe(false);
  });

  it('validates 24h times and rejects free-text links', () => {
    expect(isValidTimeOfDay('15:00')).toBe(true);
    expect(isValidTimeOfDay('00:00')).toBe(true);
    expect(isValidTimeOfDay('24:00')).toBe(false);
    expect(isValidTimeOfDay('3:00')).toBe(false);
    expect(containsLink('رابط https://example.com')).toBe(true);
    expect(containsLink('www.example.com')).toBe(true);
    expect(containsLink('تحويل بنكي عادي')).toBe(false);
  });

  it('validates IBAN values and normalizes spaces/dashes/case', () => {
    expect(normalizeIban(' sa00 0000 0000 0000 0000 0000 ')).toBe(
      'SA0000000000000000000000',
    );
    expect(isValidIban('SA0000000000000000000000')).toBe(true);
    expect(isValidIban('SA00 0000 0000 0000 0000 0000')).toBe(true);
    expect(isValidIban('NOT-AN-IBAN')).toBe(false);
    expect(isValidIban('')).toBe(false);
  });

  it('validates coordinate pairs and only emits pin links for complete in-range pairs', () => {
    expect(isValidCoordinatePair(12.3456, 45.6789)).toBe(true);
    expect(isValidCoordinatePair(-90, -180)).toBe(true);
    expect(isValidCoordinatePair(90, 180)).toBe(true);
    expect(isValidCoordinatePair(91, 45)).toBe(false);
    expect(isValidCoordinatePair(12, 181)).toBe(false);
    expect(isValidCoordinatePair(null, 45)).toBe(false);
    expect(isValidCoordinatePair(Number.NaN, 45)).toBe(false);
    expect(coordinatePinUrl(12.3456, 45.6789)).toBe(
      'https://maps.google.com/?q=12.3456,45.6789',
    );
    expect(coordinatePinUrl(null, null)).toBeNull();
    expect(coordinatePinUrl(12, null)).toBeNull();
    expect(coordinatePinUrl(91, 45)).toBeNull();
  });

  it('compares Saudi and international formatting variants of the same alert number', () => {
    expect(samePhoneNumber('0500000001', '+966 50 000 0001')).toBe(true);
    expect(samePhoneNumber('0500000001', '+966500000001')).toBe(true);
    expect(samePhoneNumber('0500000001', '0500000002')).toBe(false);
    expect(samePhoneNumber('', '')).toBe(false);
  });
});
