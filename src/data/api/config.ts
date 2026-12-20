/** Engine base URL from Vite env; never hardcode secrets or tokens here. */

const DEFAULT_API_BASE_URL = 'https://sahi-engine.yowezy.workers.dev';

const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim();

export const API_BASE_URL = configuredBaseUrl || DEFAULT_API_BASE_URL;

/** Explicit opt-in for offline demo data; production uses the engine API. */
export const USE_LOCAL_DATA = import.meta.env.VITE_USE_LOCAL_DATA === 'true';
