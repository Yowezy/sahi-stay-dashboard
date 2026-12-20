/** Helpers shared by the bot-message editor, local demo store and preview. */

import { formatDateAr, formatNights, formatSar, formatTimeAr } from './format';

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
}

/** Demo fallbacks used only when live stay data is missing in a preview. */
const SAMPLE_VALUES: Record<string, string> = {
  اسم_المنشأة: 'صاحي للشقق',
  اسم_الشقة: 'شقة الياسمين',
  رقم_الحجز: 'SS-123456',
  تاريخ_الوصول: 'السبت 19 ديسمبر',
  تاريخ_المغادرة: 'الاثنين 21 ديسمبر',
  عدد_الليالي: formatNights(2),
  المبلغ_الإجمالي: formatSar(840),
  اسم_الضيف: 'نورة الحربي',
  الموقع: 'حي الياسمين، طريق أنس بن مالك',
  المدينة: 'الرياض',
  رابط_الموقع: 'https://maps.app.goo.gl/sahi-stay',
  وقت_الدخول: '3:00 م',
  وقت_الخروج: '12:00 م',
  رقم_الجوال: '0551234567',
  رقم_الهاتف: '0551234567',
};

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function buildPreviewValues(context: BotPreviewContext): Record<string, string> {
  const values: Record<string, string> = { ...SAMPLE_VALUES };
  const set = (key: string, value: string | undefined) => {
    const next = clean(value);
    if (next) values[key] = next;
  };

  set('اسم_المنشأة', context.stayName);
  set('اسم_الشقة', context.apartmentName);
  set('اسم_الضيف', context.guestName);
  set('رقم_الحجز', context.reference);
  if (clean(context.checkIn)) {
    const date = context.checkIn!.trim();
    set('تاريخ_الوصول', formatDateAr(date, { weekday: false }));
  }
  if (clean(context.checkOut)) {
    const date = context.checkOut!.trim();
    set('تاريخ_المغادرة', formatDateAr(date, { weekday: false }));
  }
  if (typeof context.nights === 'number' && context.nights > 0) {
    set('عدد_الليالي', formatNights(context.nights));
  }
  if (typeof context.totalSar === 'number' && context.totalSar > 0) {
    set('المبلغ_الإجمالي', formatSar(context.totalSar));
  }
  set('الموقع', context.location);
  set('المدينة', context.city);
  set('رابط_الموقع', context.mapsUrl);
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
