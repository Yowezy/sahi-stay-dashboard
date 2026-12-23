import { describe, expect, it } from 'vitest';
import { BOT_MESSAGE_DEFINITIONS } from '../data/botMessages';
import {
  extractTemplateVariables,
  findVariableTokens,
  missingRequiredVariables,
  normalizeVariableName,
  renderBotMessagePreview,
  requiredVariableWarning,
  resolveTokenDeletion,
  snapCaretOutOfToken,
  variableToken,
} from './botMessages';

describe('shared bot message helpers', () => {
  it('normalizes and extracts template variables', () => {
    expect(normalizeVariableName('{{ اسم_الشقة }}')).toBe('اسم_الشقة');
    expect(variableToken('اسم_الشقة')).toBe('{{اسم_الشقة}}');
    expect(
      extractTemplateVariables('حجزك في {{اسم_الشقة}} رقم {{رقم_الحجز}} و{{اسم_الشقة}}'),
    ).toEqual(['اسم_الشقة', 'رقم_الحجز']);
    expect(extractTemplateVariables('بدون متغيرات')).toEqual([]);
  });

  it('detects missing required variables', () => {
    expect(
      missingRequiredVariables('حجزك رقم {{رقم_الحجز}}', ['رقم_الحجز', 'اسم_الشقة']),
    ).toEqual(['اسم_الشقة']);
    expect(
      missingRequiredVariables('حجزك رقم {{رقم_الحجز}} في {{اسم_الشقة}}', [
        'رقم_الحجز',
        'اسم_الشقة',
      ]),
    ).toEqual([]);
    expect(requiredVariableWarning('رقم_الحجز')).toContain('{{رقم_الحجز}}');
  });

  it('treats variable tokens as atomic for deletion and blocks required tokens', () => {
    const template = 'حجز {{رقم_الحجز}} في {{اسم_الشقة}}';
    const tokens = findVariableTokens(template);
    expect(tokens.map((token) => token.name)).toEqual(['رقم_الحجز', 'اسم_الشقة']);

    const starts = tokens.map((token) => token.start);
    // Backspace right after a token removes the whole token, not one brace.
    const removable = resolveTokenDeletion(template, tokens[1].end, tokens[1].end, 'Backspace', []);
    expect(removable).not.toBeNull();
    expect(template.slice(removable!.start, removable!.end)).toBe('{{اسم_الشقة}}');
    expect(removable!.blockedName).toBeUndefined();

    // Required variables cannot be deleted.
    const blocked = resolveTokenDeletion(template, tokens[0].end, tokens[0].end, 'Backspace', [
      'رقم_الحجز',
    ]);
    expect(blocked?.blockedName).toBe('رقم_الحجز');

    // A partial selection expands to cover the entire token.
    const partial = resolveTokenDeletion(
      template,
      starts[1] + 2,
      starts[1] + 4,
      'Backspace',
      [],
    );
    expect(partial?.start).toBe(starts[1]);
    expect(partial?.end).toBe(tokens[1].end);
  });

  it('snaps a caret out of the middle of a token', () => {
    const template = 'أهلاً {{اسم_المنشأة}}';
    const token = findVariableTokens(template)[0]!;
    const middle = token.start + 3;
    expect(snapCaretOutOfToken(template, middle, 'left').caret).toBe(token.start);
    expect(snapCaretOutOfToken(template, middle, 'right').caret).toBe(token.end);
    expect(snapCaretOutOfToken(template, token.end, 'nearest').caret).toBe(token.end);
  });

  it('ships the 11 apartment-rental bot messages with filled Najdi previews', () => {
    expect(BOT_MESSAGE_DEFINITIONS).toHaveLength(11);
    expect(BOT_MESSAGE_DEFINITIONS.map((item) => item.key)).toEqual([
      'greeting',
      'ask_dates',
      'booking_received',
      'booking_confirmed',
      'payment_reminder',
      'payment_received',
      'check_in_instructions',
      'cancelled',
      'no_availability',
      'staff_handoff',
      'thanks_goodbye',
    ]);
    const allowedVariables = new Set([
      'اسم_الضيف',
      'اسم_المنشأة',
      'اسم_الشقة',
      'الشقة',
      'رقم_الحجز',
      'تاريخ_الوصول',
      'تاريخ_المغادرة',
      'تاريخ_الدخول',
      'تاريخ_الخروج',
      'عدد_الليالي',
      'الليالي',
      'المبلغ_الإجمالي',
      'المجموع',
      'المبلغ_المطلوب',
      'مبلغ_الدفع',
      'مهلة_الدفع',
      'مهلة_تثبيت_الحجز',
      'بيانات_التحويل',
      'البنك',
      'اسم_الحساب',
      'الآيبان',
      'تعليمات_الدفع',
      'تعليمات_بعد_الدفع',
      'رابط_الموقع',
      'وقت_الدخول',
      'وقت_الخروج',
    ]);
    const clinicTerms = /طبيب|أطباء|دكتور|عيادة|خدمة|خدمات|حضور|تخصص/;

    for (const definition of BOT_MESSAGE_DEFINITIONS) {
      const usedVariables = extractTemplateVariables(definition.defaultTemplate);
      for (const name of [...usedVariables, ...definition.variables]) {
        expect(allowedVariables.has(name)).toBe(true);
      }
      for (const name of definition.requiredVariables) {
        expect(usedVariables).toContain(name);
      }
      expect(definition.label).not.toMatch(clinicTerms);
      expect(definition.defaultTemplate).not.toMatch(clinicTerms);

      const preview = renderBotMessagePreview(definition.defaultTemplate);
      expect(preview).not.toContain('{{');
      expect(preview).not.toContain('—');
      expect(preview).not.toMatch(/[٠-٩]/);
      expect(preview).not.toMatch(clinicTerms);
    }
    const bookingReceived = BOT_MESSAGE_DEFINITIONS.find(
      (item) => item.key === 'booking_received',
    )!;
    expect(bookingReceived.requiredVariables).toEqual(
      expect.arrayContaining(['رقم_الحجز', 'المبلغ_المطلوب', 'مهلة_الدفع']),
    );
    for (const required of bookingReceived.requiredVariables) {
      expect(bookingReceived.defaultTemplate).toContain(`{{${required}}}`);
    }
    const payment = BOT_MESSAGE_DEFINITIONS.find((item) => item.key === 'payment_reminder')!;
    expect(payment.requiredVariables).toEqual(
      expect.arrayContaining(['المبلغ_المطلوب', 'مهلة_الدفع', 'بيانات_التحويل']),
    );
    for (const required of payment.requiredVariables) {
      expect(payment.defaultTemplate).toContain(`{{${required}}}`);
    }
  });

  it('renders previews with live stay context and Arabic sample fallbacks', () => {
    const template =
      'أهلاً {{اسم_الضيف}} في {{اسم_المنشأة}} — حجز {{رقم_الحجز}} في {{اسم_الشقة}} من {{تاريخ_الوصول}} إلى {{تاريخ_المغادرة}} ({{عدد_الليالي}}) الإجمالي {{المبلغ_الإجمالي}} ر.س. الموقع {{الموقع}} {{رابط_الموقع}} الدخول {{وقت_الدخول}} والخروج {{وقت_الخروج}} للتواصل {{رقم_الجوال}}.';
    const preview = renderBotMessagePreview(template, {
      stayName: 'صاحي للشقق',
      apartmentName: 'شقة الياسمين',
      guestName: 'خالد الشمري',
      reference: 'SS-ABC123',
      checkIn: '2026-12-19',
      checkOut: '2026-12-21',
      nights: 2,
      totalSar: 840,
      location: 'حي الياسمين',
      mapsUrl: 'https://maps.google.com/?q=yasmin',
      checkInTime: '15:00',
      checkOutTime: '12:00',
      phone: '0551001001',
    });
    expect(preview).toContain('خالد الشمري');
    expect(preview).toContain('صاحي للشقق');
    expect(preview).toContain('SS-ABC123');
    expect(preview).toContain('شقة الياسمين');
    expect(preview).toContain('19 ديسمبر');
    expect(preview).toContain('21 ديسمبر');
    expect(preview).toContain('ليلتان');
    expect(preview).toContain('840 ر.س');
    expect(preview).toContain('https://maps.google.com/?q=yasmin');
    expect(preview).toContain('3:00 م');
    expect(preview).toContain('12:00 م');
    expect(preview).not.toContain('{{');

    const paymentPreview = renderBotMessagePreview(
      'المبلغ {{المبلغ_المطلوب}} · المهلة {{مهلة_الدفع}} · {{بيانات_التحويل}}',
      {
        totalSar: 840,
        holdExpiresAt: '2026-12-19T10:00:00.000Z',
        bankName: 'بنك تجريبي',
        accountName: 'صاحي للشقق',
        iban: 'SA0000000000000000000000',
      },
    );
    expect(paymentPreview).toContain('840 ر.س');
    expect(paymentPreview).toContain('19 ديسمبر 2026');
    expect(paymentPreview).toContain('البنك: بنك تجريبي');
    expect(paymentPreview).toContain('اسم الحساب: صاحي للشقق');
    expect(paymentPreview).toContain('SA0000000000000000000000');
    expect(paymentPreview).not.toContain('{{');

    const fallback = renderBotMessagePreview('ترحيب في {{اسم_المنشأة}} — {{متغير_غير_معروف}}');
    expect(fallback).toContain('صاحي للشقق');
    expect(fallback).toContain('—');
    expect(fallback).not.toMatch(/[٠-٩]/);
  });

  it('allows explicit empty apartment location overrides without sample fallback', () => {
    const preview = renderBotMessagePreview(
      'شقة {{اسم_الشقة}} — الموقع {{الموقع}} — {{رابط_الموقع}}',
      { apartmentName: '', location: '', mapsUrl: '' },
    );
    expect(preview).toBe('شقة  — الموقع  — ');
    expect(preview).not.toContain('sahi-stay');
    expect(preview).not.toContain('شقة الياسمين');
  });
});
