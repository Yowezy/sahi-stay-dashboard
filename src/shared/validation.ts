/** Basic Saudi/international phone check: digits plus optional +, spaces, dashes, parentheses. */
export function isValidPhoneNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

/** Accepts standard Google Maps links only (no arbitrary URLs or shorteners). */
export function isValidGoogleMapsUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  if (host === 'maps.app.goo.gl') return url.pathname.length > 1;
  if (host === 'goo.gl') return url.pathname.length > 1;
  if (host === 'maps.google.com') return true;
  const isGoogleDomain =
    /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host) || host === 'google.com';
  return isGoogleDomain && url.pathname.startsWith('/maps');
}

/** Accepts Google Maps links or any https location URL for apartment pins. */
export function isValidLocationUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  return (
    host === 'maps.google.com' ||
    host === 'maps.app.goo.gl' ||
    host === 'goo.gl' ||
    /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host) ||
    host === 'google.com'
  );
}

export function isValidTimeOfDay(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Bot-quoted free text must not carry links (engine rejects them too). */
export function containsLink(value: string): boolean {
  return /(https?:\/\/|www\.)/i.test(value);
}


export function normalizeIban(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

/** Matches the engine's IBAN validation: 2 letters, 2 digits, 11-30 alphanumerics, max 34. */
export function isValidIban(value: string): boolean {
  const iban = normalizeIban(value);
  return /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) && iban.length <= 34;
}

export function isValidCoordinatePair(latitude: number | null, longitude: number | null): boolean {
  if (latitude === null || longitude === null) return false;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

/** Returns a Google Maps pin link only for a valid latitude/longitude pair. */
export function coordinatePinUrl(
  latitude: number | null,
  longitude: number | null,
): string | null {
  if (!isValidCoordinatePair(latitude, longitude)) return null;
  return `https://maps.google.com/?q=${latitude},${longitude}`;
}

export function normalizePhoneForComparison(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('966')) return `0${digits.slice(3)}`;
  return digits;
}

export function samePhoneNumber(first: string, second: string): boolean {
  const a = normalizePhoneForComparison(first);
  const b = normalizePhoneForComparison(second);
  return Boolean(a) && a === b;
}
