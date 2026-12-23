import type { WhatsAppRepository } from '../repositories/WhatsAppRepository';
import type { WhatsAppConnection, WhatsAppConnectionStatus } from '../types';
import type { DatabaseSnapshot, LocalDatabase } from './LocalDatabase';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSuffix(length: number): string {
  let value = '';
  for (let i = 0; i < length; i += 1) {
    value += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return value;
}

/** WhatsApp Web-style 8-character pairing code (no dash, Latin uppercase letters/digits). */
function pairingCode(): string {
  return randomSuffix(8);
}

function qrPayload(): string {
  return `sahi-stay://whatsapp-link?token=${randomSuffix(16)}`;
}

function pendingQrConnection(draft: DatabaseSnapshot): WhatsAppConnection {
  const next: WhatsAppConnection = {
    status: 'pending',
    phoneNumber: draft.settings.whatsappNumber,
    connectedAt: null,
    pairingCode: null,
    qrPayload: qrPayload(),
    qrStatus: 'waiting',
  };
  draft.whatsapp = next;
  draft.settings = { ...draft.settings, whatsappStatus: 'pending' };
  return next;
}

export class LocalWhatsAppRepository implements WhatsAppRepository {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  async get(): Promise<WhatsAppConnection> {
    return this.db.read((snapshot) => ({
      ...snapshot.whatsapp,
      phoneNumber: snapshot.whatsapp.phoneNumber || snapshot.settings.whatsappNumber,
    }));
  }

  async requestQr(): Promise<WhatsAppConnection> {
    return this.db.mutate((draft) => pendingQrConnection(draft));
  }

  async requestPairingCode(phoneNumber: string): Promise<WhatsAppConnection> {
    const trimmed = phoneNumber.trim();
    return this.db.mutate((draft) => {
      const next: WhatsAppConnection = {
        status: 'pending',
        phoneNumber: trimmed || draft.settings.whatsappNumber,
        connectedAt: null,
        pairingCode: pairingCode(),
        qrPayload: null,
        qrStatus: 'waiting',
      };
      draft.whatsapp = next;
      draft.settings = { ...draft.settings, whatsappStatus: 'pending' };
      return next;
    });
  }

  async setStatus(status: WhatsAppConnectionStatus): Promise<WhatsAppConnection> {
    return this.db.mutate((draft) => {
      if (status === 'connected') {
        const next: WhatsAppConnection = {
          status: 'connected',
          phoneNumber: draft.settings.whatsappNumber,
          connectedAt: this.db.nowIso(),
          pairingCode: null,
          qrPayload: null,
          qrStatus: 'connected',
        };
        draft.whatsapp = next;
        draft.settings = { ...draft.settings, whatsappStatus: 'connected' };
        return next;
      }
      if (status === 'pending') {
        return pendingQrConnection(draft);
      }
      if (status === 'unknown') {
        const next: WhatsAppConnection = {
          status: 'unknown',
          phoneNumber: draft.settings.whatsappNumber,
          connectedAt: null,
          pairingCode: null,
          qrPayload: null,
          qrStatus: 'unknown',
        };
        draft.whatsapp = next;
        draft.settings = { ...draft.settings, whatsappStatus: 'unknown' };
        return next;
      }
      const next: WhatsAppConnection = {
        status: 'disconnected',
        phoneNumber: draft.settings.whatsappNumber,
        connectedAt: null,
        pairingCode: null,
        qrPayload: null,
        qrStatus: 'disconnected',
      };
      draft.whatsapp = next;
      draft.settings = { ...draft.settings, whatsappStatus: 'disconnected' };
      return next;
    });
  }
}
