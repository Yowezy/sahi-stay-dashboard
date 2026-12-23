import { ApiError } from '../api/errors';
import type { SettingsRepository } from '../repositories/SettingsRepository';
import type { StaySettings, StaySettingsUpdate } from '../types';
import {
  isValidGoogleMapsUrl,
  isValidIban,
  isValidPhoneNumber,
  isValidTimeOfDay,
  normalizeIban,
} from '../../shared/validation';
import type { LocalDatabase } from './LocalDatabase';

export class LocalSettingsRepository implements SettingsRepository {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  async get(): Promise<StaySettings> {
    return this.db.read((snapshot) => snapshot.settings);
  }

  async update(input: StaySettingsUpdate): Promise<StaySettings> {
    const stayName = input.stayName.trim();
    if (stayName.length < 2) throw new ApiError(400, 'invalid_name');
    const mapsUrl = input.mapsUrl.trim();
    if (!mapsUrl) throw new ApiError(400, 'maps_url_required');
    if (!isValidGoogleMapsUrl(mapsUrl)) throw new ApiError(400, 'invalid_maps_url');
    if (!isValidTimeOfDay(input.checkInTime) || !isValidTimeOfDay(input.checkOutTime)) {
      throw new ApiError(400, 'invalid_time');
    }
    const supportPhone = input.supportPhone.trim();
    if (supportPhone && !isValidPhoneNumber(supportPhone)) {
      throw new ApiError(400, 'invalid_phone');
    }
    const alertPhone = input.alertPhone.trim();
    if (alertPhone && !isValidPhoneNumber(alertPhone)) {
      throw new ApiError(400, 'invalid_phone');
    }
    const bankName = input.bankName.trim();
    if (bankName.length > 120) throw new ApiError(400, 'invalid_bank_name');
    const accountName = input.accountName.trim();
    if (accountName.length > 120) throw new ApiError(400, 'invalid_account_name');
    const iban = normalizeIban(input.iban);
    if (iban && !isValidIban(iban)) throw new ApiError(400, 'invalid_iban');

    return this.db.mutate((draft) => {
      const current = draft.settings;
      // WhatsApp connection fields are owned by the engine and never edited here.
      draft.settings = {
        ...current,
        stayName,
        city: input.city.trim(),
        description: input.description.trim(),
        location: input.location.trim(),
        mapsUrl,
        supportPhone,
        ownerPhone: current.ownerPhone,
        ownerAlertNumber: alertPhone || current.ownerPhone,
        alertPhone,
        alertPhoneConfigured: alertPhone.length > 0,
        checkInTime: input.checkInTime,
        checkOutTime: input.checkOutTime,
        paymentInstructions: input.paymentInstructions.trim(),
        bankName,
        accountName,
        iban,
        staffHandoffEnabled: input.staffHandoffEnabled === true,
      };
      return draft.settings;
    });
  }
}
