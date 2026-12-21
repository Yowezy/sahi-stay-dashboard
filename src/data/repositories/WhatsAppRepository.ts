import type { WhatsAppConnection, WhatsAppConnectionStatus } from '../types';

export interface WhatsAppRepository {
  get(): Promise<WhatsAppConnection>;
  /** Starts a QR pairing session (WhatsApp Web "Scan QR code"). */
  requestQr(): Promise<WhatsAppConnection>;
  /** Starts a phone-number pairing session returning an 8-character pairing code. */
  requestPairingCode(phoneNumber: string): Promise<WhatsAppConnection>;
  /** Local demo helper; API repositories reject this write. */
  setStatus(status: WhatsAppConnectionStatus): Promise<WhatsAppConnection>;
}
