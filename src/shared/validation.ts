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
  if (/^maps\.google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host)) return true;
  const isGoogleDomain =
    /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host) || host === 'google.com';
  return isGoogleDomain && url.pathname.startsWith('/maps');
}

/** Apartment location is a Google Maps link only; same rule as the engine. */
export function isValidLocationUrl(value: string): boolean {
  return isValidGoogleMapsUrl(value);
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
