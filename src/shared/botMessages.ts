/** Helpers shared by the bot-message editor, local demo store and preview. */

import { formatDateAr, formatDateTimeAr, formatNights, formatSar, formatTimeAr } from './format';

export const MAX_BOT_TEMPLATE_LENGTH = 500;

export function normalizeVariableName(value: string): string {
  return value
    .trim()
    .replace(/^\{\{\s*/, '')
    .replace(/\s*\}\}$/, '')
    .trim();
}

export function variableToken(name: string): string {
  return `{{${normalizeVariableName(name)}}}`;
}

export function extractTemplateVariables(template: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const pattern = /\{\{\s*([^{}]+?)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(template)) !== null) {
    const name = normalizeVariableName(match[1] ?? '');
    if (name && !seen.has(name)) {
      seen.add(name);
      found.push(name);
    }
  }
  return found;
}

export function missingRequiredVariables(
  template: string,
  requiredVariables: string[],
): string[] {
  const present = new Set(extractTemplateVariables(template));
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const raw of requiredVariables) {
    const name = normalizeVariableName(raw);
    if (name && !present.has(name) && !seen.has(name)) {
      seen.add(name);
      missing.push(name);
    }
  }
  return missing;
}

export function requiredVariableWarning(name: string): string {
  return `متغير ${variableToken(name)} إلزامي وما يمكن حذفه`;
}

export interface TemplateTokenRange {
  name: string;
  raw: string;
  start: number;
  end: number;
}

/** Every `{{variable}}` occurrence with its exact character range in the raw template. */
export function findVariableTokens(template: string): TemplateTokenRange[] {
  const tokens: TemplateTokenRange[] = [];
  const pattern = /\{\{\s*([^{}]+?)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(template)) !== null) {
    const name = normalizeVariableName(match[1] ?? '');
    if (!name) continue;
    tokens.push({
      name,
      raw: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

export interface TokenDeletionResult {
  start: number;
  end: number;
  removed: TemplateTokenRange[];
  /** Set when the edit would remove a required variable; the deletion must be blocked. */
  blockedName?: string;
}

/**
 * Resolves a Backspace/Delete edit so variable tokens behave as atomic chips:
 * a caret next to or inside a token removes the whole `{{name}}` token, and
 * required tokens block the deletion instead of being partially removed.
 */
export function resolveTokenDeletion(
  template: string,
  selectionStart: number,
  selectionEnd: number,
  key: 'Backspace' | 'Delete',
  requiredVariables: string[],
): TokenDeletionResult | null {
  const tokens = findVariableTokens(template);
  if (tokens.length === 0) return null;
  const required = new Set(requiredVariables.map(normalizeVariableName));
  const from = Math.min(selectionStart, selectionEnd);
  const to = Math.max(selectionStart, selectionEnd);

  let affected: TemplateTokenRange[] = [];
  if (from !== to) {
    affected = tokens.filter((token) => token.start < to && token.end > from);
  } else if (key === 'Backspace') {
    affected = tokens.filter((token) => token.start < from && token.end >= from);
  } else {
    affected = tokens.filter((token) => token.start <= from && token.end > from);
  }
  if (affected.length === 0) return null;

  // Expand partial selections so a selected fragment never leaves a broken `{{...` behind.
  let start = from === to ? affected[0].start : Math.min(from, affected[0].start);
  let end = from === to ? affected[0].end : Math.max(to, affected[affected.length - 1].end);
  let changed = true;
  while (changed) {
    changed = false;
    for (const token of tokens) {
      if (token.start < end && token.end > start) {
        if (token.start < start) {
          start = token.start;
          changed = true;
        }
        if (token.end > end) {
          end = token.end;
          changed = true;
        }
      }
    }
  }
  affected = tokens.filter((token) => token.start >= start && token.end <= end);
  const blocked = affected.find((token) => required.has(token.name));
  if (blocked) {
    return { start, end, removed: affected, blockedName: blocked.name };
  }
  return { start, end, removed: affected };
}

export interface AtomicCaretResult {
  caret: number;
  token?: TemplateTokenRange;
}

/**
 * Snaps a caret that landed inside a variable token to the token boundary so
 * the cursor never sits inside the atomic chip. `direction` nudges left/right
 * arrow navigation across the whole token.
 */
export function snapCaretOutOfToken(
  template: string,
  caret: number,
  direction: 'left' | 'right' | 'nearest' = 'nearest',
): AtomicCaretResult {
  for (const token of findVariableTokens(template)) {
    if (caret <= token.start || caret >= token.end) continue;
    if (direction === 'left') return { caret: token.start, token };
    if (direction === 'right') return { caret: token.end, token };
    const midpoint = token.start + (token.end - token.start) / 2;
    return { caret: caret < midpoint ? token.start : token.end, token };
  }
  return { caret };
}

export interface BotPreviewContext {
  stayName?: string;
  apartmentName?: string;
  guestName?: string;
  reference?: string;
  /** YYYY-MM-DD in Riyadh local date. */
  checkIn?: string;
  /** YYYY-MM-DD in Riyadh local date. */
  checkOut?: string;
  nights?: number;
  totalSar?: number;
  location?: string;
  city?: string;
  mapsUrl?: string;
  /** HH:mm (24h). */
  checkInTime?: string;
  /** HH:mm (24h). */
  checkOutTime?: string;
  phone?: string;
  /** ISO hold expiry for payment deadline variables. */
  holdExpiresAt?: string | null;
  bankName?: string;
  accountName?: string;
  iban?: string;
  paymentInstructions?: string;
}

/** Demo fallbacks used only when live stay data is missing in a preview. */
const SAMPLE_TRANSFER_BLOCK =
  'بيانات التحويل:\nالبنك: بنك تجريبي\nاسم الحساب: صاحي للشقق\nالآيبان:\nSA0000000000000000000000';

const SAMPLE_VALUES: Record<string, string> = {
  اسم_المنشأة: 'صاحي للشقق',
  اسم_الضيف: 'نورة الحربي',
  اسم_الشقة: 'شقة الياسمين',
  الشقة: 'شقة الياسمين',
  رقم_الحجز: 'SS-123456',
  تاريخ_الوصول: 'السبت 19 ديسمبر',
  تاريخ_المغادرة: 'الاثنين 21 ديسمبر',
  تاريخ_الدخول: 'السبت 19 ديسمبر',
  تاريخ_الخروج: 'الاثنين 21 ديسمبر',
  عدد_الليالي: formatNights(2),
  الليالي: formatNights(2),
  المجموع: '840',
  المبلغ_الإجمالي: formatSar(840),
  المبلغ_المطلوب: formatSar(840),
  مبلغ_الدفع: formatSar(840),
  مهلة_الدفع: 'السبت 19 ديسمبر، 1:00 م',
  مهلة_تثبيت_الحجز: 'السبت 19 ديسمبر، 1:00 م',
  بيانات_التحويل: SAMPLE_TRANSFER_BLOCK,
  البنك: 'بنك تجريبي',
  اسم_الحساب: 'صاحي للشقق',
  الآيبان: 'SA0000000000000000000000',
  تعليمات_الدفع: 'حوّل الإجمالي ثم أرسل صورة الإيصال.',
  تعليمات_بعد_الدفع: 'بعد ما تحوّل اكتب «دفعت» وبنتأكد ونأكد لك الحجز.',
  الموقع: 'حي الياسمين، طريق أنس بن مالك',
  المدينة: 'الرياض',
  رابط_الموقع: 'https://maps.app.goo.gl/sahi-stay',
  وقت_الدخول: '3:00 م',
  وقت_الخروج: '12:00 م',
  رقم_الجوال: '0500000000',
  رقم_الهاتف: '0500000000',
};

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function buildPreviewValues(context: BotPreviewContext): Record<string, string> {
  const values: Record<string, string> = { ...SAMPLE_VALUES };
  const set = (key: string, value: string | undefined, allowEmpty = false) => {
    if (value === undefined) return;
    const next = clean(value);
    if (next) values[key] = next;
    else if (allowEmpty) values[key] = '';
  };

  set('اسم_المنشأة', context.stayName);
  if (context.apartmentName !== undefined) {
    set('اسم_الشقة', context.apartmentName, true);
    set('الشقة', context.apartmentName, true);
  } else {
    set('اسم_الشقة', undefined);
  }
  set('اسم_الضيف', context.guestName);
  set('رقم_الحجز', context.reference);
  if (clean(context.checkIn)) {
    const formatted = formatDateAr(context.checkIn!.trim(), { weekday: false });
    set('تاريخ_الوصول', formatted);
    set('تاريخ_الدخول', formatted);
  }
  if (clean(context.checkOut)) {
    const formatted = formatDateAr(context.checkOut!.trim(), { weekday: false });
    set('تاريخ_المغادرة', formatted);
    set('تاريخ_الخروج', formatted);
  }
  if (typeof context.nights === 'number' && context.nights > 0) {
    const nights = formatNights(context.nights);
    set('عدد_الليالي', nights);
    set('الليالي', nights);
  }
  if (typeof context.totalSar === 'number' && context.totalSar > 0) {
    set('المجموع', String(context.totalSar));
    const total = formatSar(context.totalSar);
    set('المبلغ_الإجمالي', total);
    set('المبلغ_المطلوب', total);
    set('مبلغ_الدفع', total);
  }
  if (clean(context.holdExpiresAt ?? undefined)) {
    const deadline = formatDateTimeAr(context.holdExpiresAt);
    if (deadline) {
      set('مهلة_الدفع', deadline);
      set('مهلة_تثبيت_الحجز', deadline);
    }
  }
  set('البنك', context.bankName);
  set('اسم_الحساب', context.accountName);
  set('الآيبان', context.iban);
  set('تعليمات_الدفع', context.paymentInstructions);
  const bank = clean(context.bankName);
  const accountName = clean(context.accountName);
  const iban = clean(context.iban);
  if (bank || accountName || iban) {
    const lines = ['بيانات التحويل:'];
    if (bank) lines.push(`البنك: ${bank}`);
    if (accountName) lines.push(`اسم الحساب: ${accountName}`);
    if (iban) lines.push('الآيبان:', iban);
    set('بيانات_التحويل', lines.join('\n'));
  } else {
    set('بيانات_التحويل', context.paymentInstructions);
  }
  if (context.location !== undefined) set('الموقع', context.location, true);
  set('المدينة', context.city);
  if (context.mapsUrl !== undefined) set('رابط_الموقع', context.mapsUrl, true);
  if (clean(context.checkInTime)) {
    set('وقت_الدخول', formatTimeAr(context.checkInTime!.trim()));
  }
  if (clean(context.checkOutTime)) {
    set('وقت_الخروج', formatTimeAr(context.checkOutTime!.trim()));
  }
  set('رقم_الجوال', context.phone);
  set('رقم_الهاتف', context.phone);
  return values;
}

/**
 * Replaces template variables with live stay values when available and
 * realistic sample values otherwise; never shows placeholder filler or
 * Arabic-Indic digits.
 */
export function renderBotMessagePreview(
  template: string,
  context: BotPreviewContext = {},
): string {
  const values = buildPreviewValues(context);
  return template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_match, rawName: string) => {
    const name = normalizeVariableName(rawName);
    return values[name] ?? '—';
  });
}
