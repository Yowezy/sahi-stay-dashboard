import { FeatureUnavailableError } from '../errors';
import type { WhatsAppRepository } from '../repositories/WhatsAppRepository';
import type { WhatsAppConnection, WhatsAppConnectionStatus } from '../types';
import type { ApiClient } from './ApiClient';
import { ApiError } from './errors';
import { mapApiWhatsAppConnection } from './mappers';
import type { ApiWhatsAppConnection } from './types';

const LINK_STATUS_PATH = '/api/whatsapp-link/status';
const LINK_QR_PATH = '/api/whatsapp-link/qr';
const LINK_PAIRING_CODE_PATH = '/api/whatsapp-link/pairing-code';
const MOCK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Engine endpoints that are not available yet (404/405/501) fall back to a
 * small in-memory mock so the WhatsApp link screen stays usable. All mock
 * behaviour lives in this single API file and can be deleted once the engine
 * endpoints are live.
 */
function isEndpointNotReady(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 404 || error.status === 405 || error.status === 501)
  );
}

function randomSuffix(length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let value = '';
  for (const byte of bytes) value += MOCK_CODE_ALPHABET[byte % MOCK_CODE_ALPHABET.length];
  return value;
}

export class ApiWhatsAppRepository implements WhatsAppRepository {
  private readonly client: ApiClient;
  private mockConnection: WhatsAppConnection | null = null;

  constructor(client: ApiClient) {
    this.client = client;
  }

  private mockState(): WhatsAppConnection {
    if (!this.mockConnection) {
      this.mockConnection = {
        status: 'disconnected',
        phoneNumber: '',
        connectedAt: null,
        pairingCode: null,
        qrPayload: null,
      };
    }
    return { ...this.mockConnection };
  }

  private setMockState(next: WhatsAppConnection): WhatsAppConnection {
    this.mockConnection = next;
    return { ...next };
  }

  async get(): Promise<WhatsAppConnection> {
    try {
      const dto = await this.client.get<ApiWhatsAppConnection>(LINK_STATUS_PATH);
      return mapApiWhatsAppConnection(dto);
    } catch (error) {
      if (!isEndpointNotReady(error)) throw error;
      return this.mockState();
    }
  }

  async requestQr(): Promise<WhatsAppConnection> {
    try {
      const dto = await this.client.post<ApiWhatsAppConnection>(LINK_QR_PATH);
      return mapApiWhatsAppConnection(dto);
    } catch (error) {
      if (!isEndpointNotReady(error)) throw error;
      const current = this.mockState();
      return this.setMockState({
        status: 'pending',
        phoneNumber: current.phoneNumber,
        connectedAt: null,
        pairingCode: null,
        qrPayload: `https://web.whatsapp.com/#sahi-stay-link-${randomSuffix(20)}`,
      });
    }
  }

  async requestPairingCode(phoneNumber: string): Promise<WhatsAppConnection> {
    const trimmed = phoneNumber.trim();
    try {
      const dto = await this.client.post<ApiWhatsAppConnection>(LINK_PAIRING_CODE_PATH, {
        phoneNumber: trimmed,
      });
      return mapApiWhatsAppConnection(dto);
    } catch (error) {
      if (!isEndpointNotReady(error)) throw error;
      const current = this.mockState();
      return this.setMockState({
        status: 'pending',
        phoneNumber: trimmed || current.phoneNumber,
        connectedAt: null,
        pairingCode: randomSuffix(8),
        qrPayload: null,
      });
    }
  }

  async setStatus(_status: WhatsAppConnectionStatus): Promise<WhatsAppConnection> {
    throw new FeatureUnavailableError('تغيير حالة اتصال واتساب من اللوحة غير متاح');
  }
}
