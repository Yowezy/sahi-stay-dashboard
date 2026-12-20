import type { WhatsAppRepository } from '../repositories/WhatsAppRepository';
import type { WhatsAppConnection, WhatsAppConnectionStatus } from '../types';
import type { LocalDatabase } from './LocalDatabase';

function pairingCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `SAHI-${suffix}`;
}

function qrPayloadFor(code: string): string {
  return `sahi-stay://pair?code=${code}`;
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

  async refreshPairing(): Promise<WhatsAppConnection> {
    return this.db.mutate((draft) => {
      const code = pairingCode();
      const next: WhatsAppConnection = {
        status: 'pending',
        phoneNumber: draft.settings.whatsappNumber,
        connectedAt: null,
        pairingCode: code,
        qrPayload: qrPayloadFor(code),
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
        };
        draft.whatsapp = next;
        draft.settings = { ...draft.settings, whatsappStatus: 'connected' };
        return next;
      }
      if (status === 'pending') {
        const code = draft.whatsapp.pairingCode ?? pairingCode();
        const next: WhatsAppConnection = {
          status: 'pending',
          phoneNumber: draft.settings.whatsappNumber,
          connectedAt: null,
          pairingCode: code,
          qrPayload: qrPayloadFor(code),
        };
        draft.whatsapp = next;
        draft.settings = { ...draft.settings, whatsappStatus: 'pending' };
        return next;
      }
      const next: WhatsAppConnection = {
        status: 'disconnected',
        phoneNumber: draft.settings.whatsappNumber,
        connectedAt: null,
        pairingCode: null,
        qrPayload: null,
      };
      draft.whatsapp = next;
      draft.settings = { ...draft.settings, whatsappStatus: 'disconnected' };
      return next;
    });
  }
}
