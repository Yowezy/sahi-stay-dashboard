import { describe, expect, it } from 'vitest';
import { BOT_MESSAGE_DEFINITIONS } from './botMessages';

// Engine contract snapshot: sahi-platform-core src/modules/stay/messages.ts
// (STAY_BOT_MESSAGES). Dashboard defaults must mirror the engine exactly:
// key, defaultTemplate, variables (order included, no duplicates), and
// requiredVariables for all 11 messages. Update both sides together.
const ENGINE_CATALOG = [
  {
    "key": "greeting",
    "defaultTemplate": "يا هلا فيك، حياك الله 🌷\nوش حاب نساعدك فيه؟",
    "variables": [
      "اسم_المنشأة",
      "اسم_الضيف"
    ],
    "requiredVariables": []
  },
  {
    "key": "ask_dates",
    "defaultTemplate": "متى تبي يكون دخولك؟",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة",
      "تاريخ_الوصول",
      "تاريخ_المغادرة",
      "تاريخ_الدخول",
      "تاريخ_الخروج",
      "عدد_الليالي",
      "الليالي",
      "المبلغ_الإجمالي",
      "المجموع"
    ],
    "requiredVariables": []
  },
  {
    "key": "booking_received",
    "defaultTemplate": "تم حجز الشقة لك مؤقتًا 🙌\nالشقة: {{اسم_الشقة}}\nالدخول: {{تاريخ_الوصول}}\nالخروج: {{تاريخ_المغادرة}}\nالمجموع: {{المجموع}} ر.س\nالمبلغ المطلوب تحويله: {{المبلغ_المطلوب}}\nرقم الحجز: {{رقم_الحجز}}\nآخر موعد لإتمام الدفع: {{مهلة_الدفع}} (بتوقيت الرياض).",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة",
      "الشقة",
      "رقم_الحجز",
      "تاريخ_الوصول",
      "تاريخ_المغادرة",
      "تاريخ_الدخول",
      "تاريخ_الخروج",
      "عدد_الليالي",
      "الليالي",
      "المبلغ_الإجمالي",
      "المجموع",
      "المبلغ_المطلوب",
      "مبلغ_الدفع",
      "مهلة_الدفع",
      "مهلة_تثبيت_الحجز",
      "بيانات_التحويل",
      "البنك",
      "اسم_الحساب",
      "الآيبان",
      "تعليمات_الدفع",
      "تعليمات_بعد_الدفع",
      "رابط_الموقع"
    ],
    "requiredVariables": [
      "رقم_الحجز",
      "المبلغ_المطلوب",
      "مهلة_الدفع"
    ]
  },
  {
    "key": "booking_confirmed",
    "defaultTemplate": "تم تأكيد حجزك 🙌\nرقم الحجز: {{رقم_الحجز}}",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة",
      "الشقة",
      "رقم_الحجز",
      "تاريخ_الوصول",
      "تاريخ_المغادرة",
      "تاريخ_الدخول",
      "تاريخ_الخروج",
      "عدد_الليالي",
      "الليالي",
      "المبلغ_الإجمالي",
      "المجموع",
      "رابط_الموقع",
      "وقت_الدخول",
      "وقت_الخروج"
    ],
    "requiredVariables": [
      "رقم_الحجز"
    ]
  },
  {
    "key": "payment_reminder",
    "defaultTemplate": "{{بيانات_التحويل}}\nبعد التحويل، أرفق صورة الإيصال أو ملف PDF هنا في المحادثة.\nواكتب «دفعت» بعد إرسال التحويل.\nبنتأكد من الدفع ونأكد لك الحجز.",
    "variables": [
      "رقم_الحجز",
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة",
      "تاريخ_الوصول",
      "تاريخ_المغادرة",
      "تاريخ_الدخول",
      "تاريخ_الخروج",
      "عدد_الليالي",
      "الليالي",
      "المبلغ_الإجمالي",
      "المجموع",
      "المبلغ_المطلوب",
      "مبلغ_الدفع",
      "مهلة_الدفع",
      "مهلة_تثبيت_الحجز",
      "بيانات_التحويل",
      "البنك",
      "اسم_الحساب",
      "الآيبان",
      "تعليمات_الدفع",
      "تعليمات_بعد_الدفع"
    ],
    "requiredVariables": [
      "بيانات_التحويل"
    ]
  },
  {
    "key": "payment_received",
    "defaultTemplate": "وصلنا إثبات الدفع لحجز {{رقم_الحجز}} 🙌\nبنتأكد من الإيصال ونتحقق من الدفع.\nوبعد اعتماده، بنأكد لك الحجز ونرسل لك تفاصيل الدخول.",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة",
      "تاريخ_الوصول",
      "تاريخ_المغادرة",
      "تاريخ_الدخول",
      "تاريخ_الخروج",
      "عدد_الليالي",
      "الليالي",
      "المبلغ_الإجمالي",
      "المجموع",
      "رقم_الحجز",
      "المبلغ_الإجمالي",
      "المجموع",
      "المبلغ_المطلوب",
      "مبلغ_الدفع",
      "مهلة_الدفع",
      "مهلة_تثبيت_الحجز",
      "بيانات_التحويل",
      "البنك",
      "اسم_الحساب",
      "الآيبان",
      "تعليمات_الدفع",
      "تعليمات_بعد_الدفع"
    ],
    "requiredVariables": [
      "رقم_الحجز"
    ]
  },
  {
    "key": "check_in_instructions",
    "defaultTemplate": "بنرسل لك تفاصيل الدخول قبل وصولك بحوالي ساعتين.",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة",
      "تاريخ_الوصول",
      "تاريخ_المغادرة",
      "تاريخ_الدخول",
      "تاريخ_الخروج",
      "عدد_الليالي",
      "الليالي",
      "رابط_الموقع",
      "وقت_الدخول",
      "وقت_الخروج"
    ],
    "requiredVariables": []
  },
  {
    "key": "cancelled",
    "defaultTemplate": "تم إلغاء حجزك {{رقم_الحجز}}.\nحياك الله بأي وقت، ونسعد بخدمتك مرة ثانية.",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة",
      "تاريخ_الوصول",
      "تاريخ_المغادرة",
      "تاريخ_الدخول",
      "تاريخ_الخروج",
      "عدد_الليالي",
      "الليالي",
      "رقم_الحجز"
    ],
    "requiredVariables": []
  },
  {
    "key": "no_availability",
    "defaultTemplate": "للأسف، ما فيه شقق متاحة من {{تاريخ_الدخول}}.\nجرّب تاريخ ثاني.",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة",
      "تاريخ_الدخول",
      "تاريخ_الوصول",
      "تاريخ_المغادرة",
      "عدد_الليالي",
      "الليالي"
    ],
    "requiredVariables": []
  },
  {
    "key": "staff_handoff",
    "defaultTemplate": "أبشر، بنحوّلك على فريقنا وبيتواصلون معك قريب.",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة"
    ],
    "requiredVariables": []
  },
  {
    "key": "thanks_goodbye",
    "defaultTemplate": "الله يعافيك، حياك بأي وقت.",
    "variables": [
      "اسم_الضيف",
      "اسم_المنشأة",
      "اسم_الشقة"
    ],
    "requiredVariables": []
  }
] as const;

describe('bot message defaults mirror the engine catalog', () => {
  it('matches all 11 engine definitions exactly', () => {
    expect(BOT_MESSAGE_DEFINITIONS).toHaveLength(11);
    expect(
      BOT_MESSAGE_DEFINITIONS.map(
        ({ key, defaultTemplate, variables, requiredVariables }) => ({
          key,
          defaultTemplate,
          variables,
          requiredVariables,
        }),
      ),
    ).toEqual(ENGINE_CATALOG);
  });

  it('payment_reminder variables contain no duplicates', () => {
    const reminder = BOT_MESSAGE_DEFINITIONS.find(
      (definition) => definition.key === 'payment_reminder',
    );
    expect(reminder).toBeDefined();
    expect(new Set(reminder?.variables).size).toBe(reminder?.variables.length);
  });
});
