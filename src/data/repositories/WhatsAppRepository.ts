import type { WhatsAppConnection, WhatsAppConnectionStatus } from '../types';

export interface WhatsAppRepository {
  get(): Promise<WhatsAppConnection>;
  /** Starts a new pairing session; returns pending connection details or refreshed state. */
  refreshPairing(): Promise<WhatsAppConnection>;
  /** Local demo helper; API repositories reject this write. */
  setStatus(status: WhatsAppConnectionStatus): Promise<WhatsAppConnection>;
}
