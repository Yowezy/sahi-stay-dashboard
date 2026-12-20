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
