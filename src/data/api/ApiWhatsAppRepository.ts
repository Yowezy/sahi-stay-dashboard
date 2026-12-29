import { FeatureUnavailableError } from '../errors';
import type { WhatsAppRepository } from '../repositories/WhatsAppRepository';
import type { WhatsAppConnection, WhatsAppConnectionStatus } from '../types';
import type { ApiClient } from './ApiClient';
import { ApiError } from './errors';
import { mapApiWhatsAppConnection } from './mappers';
import type { ApiWhatsAppConnection } from './types';
import { assertOwnerWrite } from './writeAccess';
import { WHATSAPP_NO_LINK_CHANNEL_MESSAGE } from '../../shared/labels';

const LINK_STATUS_PATH = '/api/whatsapp-link/status';
const LINK_QR_PATH = '/api/whatsapp-link/qr';
const LINK_PAIRING_CODE_PATH = '/api/whatsapp-link/pairing-code';
const LINK_UNAVAILABLE_MESSAGE =
  'ربط واتساب غير متاح حالياً من محرك صاحي للشقق. حاول مرة ثانية بعد قليل.';

/**
 * Engine endpoints that are not available yet (404/405/501) surface as a typed
 * unavailable error instead of inventing a pairing code or QR payload.
 */
function toLinkError(error: unknown): unknown {
  if (error instanceof ApiError && error.code === 'no_link_channel') {
    return new FeatureUnavailableError(WHATSAPP_NO_LINK_CHANNEL_MESSAGE);
  }
  if (
    error instanceof ApiError &&
    (error.status === 404 || error.status === 405 || error.status === 501)
  ) {
    return new FeatureUnavailableError(LINK_UNAVAILABLE_MESSAGE);
  }
  return error;
}

export class ApiWhatsAppRepository implements WhatsAppRepository {
  private readonly client: ApiClient;
  private readonly canWrite: boolean;

  constructor(client: ApiClient, canWrite = false) {
    this.client = client;
    this.canWrite = canWrite;
  }

  async get(): Promise<WhatsAppConnection> {
    try {
      const dto = await this.client.get<ApiWhatsAppConnection>(LINK_STATUS_PATH);
      const connection = mapApiWhatsAppConnection(dto);
      if (this.canWrite) return connection;
      return { ...connection, qrPayload: null, pairingCode: null };
    } catch (error) {
      throw toLinkError(error);
    }
  }

  async requestQr(): Promise<WhatsAppConnection> {
    assertOwnerWrite(this.canWrite);
    try {
      const dto = await this.client.post<ApiWhatsAppConnection>(LINK_QR_PATH);
      return mapApiWhatsAppConnection(dto);
    } catch (error) {
      throw toLinkError(error);
    }
  }

  async requestPairingCode(phoneNumber: string): Promise<WhatsAppConnection> {
    assertOwnerWrite(this.canWrite);
    const trimmed = phoneNumber.trim();
    try {
      const dto = await this.client.post<ApiWhatsAppConnection>(LINK_PAIRING_CODE_PATH, {
        phoneNumber: trimmed,
      });
      return mapApiWhatsAppConnection(dto);
    } catch (error) {
      throw toLinkError(error);
    }
  }

  async setStatus(_status: WhatsAppConnectionStatus): Promise<WhatsAppConnection> {
    throw new FeatureUnavailableError('تغيير حالة اتصال واتساب من اللوحة غير متاح');
  }
}
