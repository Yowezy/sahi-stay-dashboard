import type { BotMessage, BotMessageKey } from './types';
import { extractTemplateVariables, missingRequiredVariables } from '../shared/botMessages';

export interface BotMessageDefinition {
  key: BotMessageKey;
  label: string;
  defaultTemplate: string;
  variables: string[];
  requiredVariables: string[];
}

const GUEST = 'اسم_الضيف';
const FACILITY = 'اسم_المنشأة';
const APT = 'اسم_الشقة';
const LEGACY_APT = 'الشقة';
const BOOKING_ID = 'رقم_الحجز';
const DATES = ['تاريخ_الوصول', 'تاريخ_المغادرة', 'تاريخ_الدخول', 'تاريخ_الخروج'];
const NIGHTS = ['عدد_الليالي', 'الليالي'];
const TOTAL = ['المبلغ_الإجمالي', 'المجموع'];
const PAYMENT_AND_TRANSFER = [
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
];
const LOCATION = ['رابط_الموقع'];
const TIMES = ['وقت_الدخول', 'وقت_الخروج'];
const BOOKING_VARS = [
  GUEST,
  FACILITY,
  APT,
  LEGACY_APT,
  BOOKING_ID,
  ...DATES,
  ...NIGHTS,
  ...TOTAL,
];
const PAYMENT_VARS = [BOOKING_ID, ...TOTAL, ...PAYMENT_AND_TRANSFER];

/** Najdi baseline replies for the 11 core apartment-rental messages the Stay bot sends.
 * Defaults and variable catalogs mirror the engine Stay bot catalog exactly. */
export const BOT_MESSAGE_DEFINITIONS: BotMessageDefinition[] = [
  {
    key: 'greeting',
    label: 'رسالة الترحيب',
    defaultTemplate: 'يا هلا فيك، حياك الله 🌷\nوش نقدر نخدمك فيه؟',
    variables: [FACILITY, GUEST],
    requiredVariables: [],
  },
  {
    key: 'ask_dates',
    label: 'الرد على الاستفسار عن الإتاحة',
    defaultTemplate: 'متى تبي تدخل؟',
    variables: [GUEST, FACILITY, APT, ...DATES, ...NIGHTS, ...TOTAL],
    requiredVariables: [],
  },
  {
    key: 'booking_received',
    label: 'طلب الحجز',
    defaultTemplate:
      'ثبتنا لك الحجز مؤقتًا 🙌\n' +
      '{{اسم_الشقة}}\n' +
      'الدخول: {{تاريخ_الوصول}}\n' +
      'الخروج: {{تاريخ_المغادرة}}\n' +
      'المجموع: {{المجموع}} ر.س\n' +
      'المبلغ المطلوب تحويله: {{المبلغ_المطلوب}}\n' +
      'رقم الحجز: {{رقم_الحجز}}\n' +
      'مهلة تثبيت الحجز: {{مهلة_الدفع}} (بتوقيت الرياض)',
    variables: [...BOOKING_VARS, ...PAYMENT_AND_TRANSFER, ...LOCATION],
    requiredVariables: [BOOKING_ID, 'المبلغ_المطلوب', 'مهلة_الدفع'],
  },
  {
    key: 'booking_confirmed',
    label: 'تأكيد الحجز مع تفاصيل الدخول والموقع',
    defaultTemplate: 'تم تأكيد حجزك 🙌\nرقم الحجز: {{رقم_الحجز}}',
    variables: [...BOOKING_VARS, ...LOCATION, ...TIMES],
    requiredVariables: [BOOKING_ID],
  },
  {
    key: 'payment_reminder',
    label: 'تعليمات الدفع',
    defaultTemplate:
      'حجزك {{رقم_الحجز}} في {{اسم_الشقة}}\n' +
      'المبلغ المطلوب: {{المبلغ_المطلوب}}\n' +
      'مهلة تثبيت الحجز: {{مهلة_الدفع}} (بتوقيت الرياض)\n' +
      '{{بيانات_التحويل}}\n' +
      'أرفق صورة الإيصال أو ملف PDF هنا في نفس المحادثة.\n' +
      '{{تعليمات_بعد_الدفع}}',
    variables: [GUEST, FACILITY, APT, ...DATES, ...NIGHTS, ...TOTAL, ...PAYMENT_VARS],
    requiredVariables: [BOOKING_ID, 'المبلغ_المطلوب', 'مهلة_الدفع', 'بيانات_التحويل'],
  },
  {
    key: 'payment_received',
    label: 'استلام الدفع بانتظار تأكيد المالك',
    defaultTemplate:
      'وصلنا إنك دفعت لحجز {{رقم_الحجز}}. بنتأكد من الدفع ونأكد لك الحجز قريب.',
    variables: [GUEST, FACILITY, APT, ...DATES, ...NIGHTS, ...TOTAL, ...PAYMENT_VARS],
    requiredVariables: [BOOKING_ID],
  },
  {
    key: 'check_in_instructions',
    label: 'تذكير قبل الدخول',
    defaultTemplate: 'بنرسل لك تفاصيل الدخول قبل وصولك بحوالي ساعتين.',
    variables: [GUEST, FACILITY, APT, ...DATES, ...NIGHTS, ...LOCATION, ...TIMES],
    requiredVariables: [],
  },
  {
    key: 'cancelled',
    label: 'إلغاء الحجز',
    defaultTemplate: 'تم إلغاء حجزك {{رقم_الحجز}}. حياك الله بأي وقت ثاني.',
    variables: [GUEST, FACILITY, APT, ...DATES, ...NIGHTS, BOOKING_ID],
    requiredVariables: [],
  },
  {
    key: 'no_availability',
    label: 'لا يوجد توفر مع عرض قائمة الانتظار',
    defaultTemplate: 'للأسف، ما فيه شقق متاحة من {{تاريخ_الدخول}}.\nجرّب تاريخ ثاني.',
    variables: [
      GUEST,
      FACILITY,
      APT,
      'تاريخ_الدخول',
      'تاريخ_الوصول',
      'تاريخ_المغادرة',
      ...NIGHTS,
    ],
    requiredVariables: [],
  },
  {
    key: 'staff_handoff',
    label: 'التحويل لأحد الموظفين',
    defaultTemplate: 'أبشر، بحوّلك على فريقنا وبيتواصلون معك قريب.',
    variables: [GUEST, FACILITY],
    requiredVariables: [],
  },
  {
    key: 'thanks_goodbye',
    label: 'شكر بعد الخروج',
    defaultTemplate: 'الله يعافيك، حياك بأي وقت.',
    variables: [GUEST, FACILITY, APT],
    requiredVariables: [],
  },
];

export function createDefaultBotMessages(): BotMessage[] {
  return BOT_MESSAGE_DEFINITIONS.map((definition) => ({
    key: definition.key,
    label: definition.label,
    defaultTemplate: definition.defaultTemplate,
    template: definition.defaultTemplate,
    isModified: false,
    variables: [...definition.variables],
    requiredVariables: [...definition.requiredVariables],
    updatedBy: null,
    updatedAt: null,
  }));
}

/**
 * Reconciles a stored local snapshot with the current engine catalog.
 * Stored defaults are refreshed to the new engine defaults. Owner-customized
 * templates are preserved when every variable is allowed and every required
 * variable is present; otherwise they reset to the new default.
 */
export function reconcileBotMessages(stored: BotMessage[] | undefined): BotMessage[] {
  const defaults = createDefaultBotMessages();
  if (!stored || stored.length === 0) return defaults;
  const byKey = new Map(stored.map((message) => [message.key, message]));
  return defaults.map((definition) => {
    const previous = byKey.get(definition.key);
    if (!previous) return definition;
    const template = typeof previous.template === 'string' ? previous.template : '';
    const customized =
      previous.isModified === true &&
      Boolean(template.trim()) &&
      template !== definition.defaultTemplate;
    if (!customized) return definition;
    const allowed = new Set(definition.variables);
    const unknown = extractTemplateVariables(template).some((name) => !allowed.has(name));
    const missing = missingRequiredVariables(template, definition.requiredVariables).length > 0;
    if (unknown || missing) return definition;
    return {
      ...definition,
      template,
      isModified: true,
      updatedBy: previous.updatedBy ?? null,
      updatedAt: previous.updatedAt ?? null,
    };
  });
}
