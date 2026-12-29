import {
  BookingConflictError,
  FeatureUnavailableError,
  InvalidReferenceError,
  RecordInUseError,
  RecordNotFoundError,
} from '../errors';

/** API failures normalized to short Arabic staff-facing messages. */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** Raw error payload from the engine, for structured bodies such as onboarding missing[]. */
  readonly details?: unknown;

  constructor(status: number, code: string, message?: string, details?: unknown) {
    super(message ?? code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function toArabicErrorMessage(error: unknown): string {
  if (error instanceof FeatureUnavailableError) {
    return error.messageAr;
  }
  if (error instanceof BookingConflictError) {
    return `الشقة محجوزة في بعض التواريخ المختارة (${error.conflict.reference}). اختر تواريخ مختلفة.`;
  }
  if (error instanceof RecordInUseError) {
    return error.recordType === 'apartment'
      ? 'ما يمكن حذف الشقة لأن عليها حجوزات قادمة نشطة. ألغِ الحجوزات أو احذفها أولاً.'
      : 'ما يمكن حذف المنسق لأن عليه حجوزات قادمة نشطة. انقل الحجوزات لمنسق آخر أولاً.';
  }
  if (error instanceof RecordNotFoundError) {
    return 'العنصر المطلوب غير موجود. حدّث الصفحة وحاول مرة ثانية.';
  }
  if (error instanceof InvalidReferenceError) {
    return 'فيه بيانات مرتبطة غير صحيحة. تحقق من الشقة والمنسق والتواريخ وحاول مرة ثانية.';
  }
  if (!isApiError(error)) {
    return 'تعذّر إكمال الطلب. حاول مرة ثانية.';
  }

  if (error.code === 'network') {
    return 'تعذّر الاتصال بمحرك صاحي للشقق. تأكد من الاتصال بالإنترنت وحاول مرة ثانية.';
  }
  if (error.code === 'invalid_credentials') {
    return 'بيانات الدخول غير صحيحة. تأكد من البريد الإلكتروني وكلمة المرور.';
  }
  if (error.status === 429 || error.code === 'too_many_attempts') {
    return 'محاولات دخول كثيرة. انتظر شوي وحاول مرة ثانية.';
  }
  if (error.status === 401 || error.code === 'unauthorized') {
    return 'انتهت جلسة الدخول. سجّل الدخول من جديد.';
  }
  if (error.code === 'no_stay') {
    return 'هذا الحساب غير مرتبط بمنشأة. تواصل مع فريق صاحي للشقق.';
  }
  if (error.code === 'phone_mismatch') {
    return 'هذا الرقم مختلف عن رقم واتساب المنشأة المسجل. اكتب رقم المنشأة نفسه.';
  }
  if (error.code === 'no_link_channel') {
    return 'جلسة الربط مرتبطة بحساب آخر حاليًا. لا يمكن ربط أكثر من حساب بنفس الجلسة.';
  }
  if (error.code === 'phone_required') {
    return 'اكتب رقم واتساب المنشأة بصيغة صحيحة، مثال: 05XXXXXXXX.';
  }
  if (error.status === 403 || error.code === 'forbidden') {
    return 'ما عندك صلاحية لهذا الإجراء. تعديل البيانات متاح لصاحب حساب المنشأة فقط.';
  }
  if (error.code === 'maps_url_required') {
    return 'حط رابط خرائط Google صحيح';
  }
  if (error.code === 'invalid_maps_url') {
    return 'رابط Google Maps غير صحيح. تأكد أنه رابط خرائط Google يبدأ بـ https://.';
  }
  if (error.code === 'invalid_time') {
    return 'وقت الدخول أو الخروج غير صحيح. استخدم صيغة 24 ساعة مثل 15:00.';
  }
  if (error.code === 'empty_template') {
    return 'نص الرسالة فارغ. اكتب رسالة قبل الحفظ.';
  }
  if (error.code === 'template_too_long') {
    return 'نص الرسالة طويل جداً. الحد الأقصى 500 حرف.';
  }
  if (error.code === 'unknown_variable') {
    return 'فيه متغير غير معروف. استخدم أزرار المتغيرات المتاحة لهذه الرسالة فقط.';
  }
  if (error.code === 'required_variable_missing') {
    return 'فيه متغير إلزامي ناقص. رجّع المتغير الإلزامي قبل الحفظ.';
  }
  if (error.code === 'links_not_allowed') {
    return 'ما مسموح تحط روابط هنا.';
  }
  if (error.code === 'invalid_reason') {
    return 'اكتب سبب رفض الإثبات من 3 إلى 500 حرف.';
  }
  if (error.code === 'proof_not_rejectable') {
    return 'هذا الإثبات تم التعامل معه أو لم يعد بانتظار التأكيد. حدّث القائمة.';
  }
  if (error.code === 'invalid_name') {
    return 'الاسم غير صحيح. تأكد من طوله ومن أنه ضمن الحدود المسموحة.';
  }
  if (error.code === 'invalid_phone') {
    return 'رقم الجوال غير صحيح. تأكد من الرقم وحاول مرة ثانية.';
  }
  if (error.code === 'invalid_body') {
    return 'بيانات الطلب غير صحيحة. تأكد من الحقول وحاول مرة ثانية.';
  }
  if (error.code === 'invalid_photo') {
    return 'الصورة غير صحيحة. حط صورة JPG أو PNG أو WebP بحجم 1.5 ميجا كحد أقصى.';
  }
  if (error.code === 'invalid_location_url') {
    return 'رابط موقع الشقة مطلوب. حط رابط خرائط Google صحيح يبدأ بـ https://.';
  }
  if (error.code === 'invalid_bank_name') {
    return 'اسم البنك غير صحيح. تأكد من طوله (الحد 120 حرفاً).';
  }
  if (error.code === 'invalid_account_name') {
    return 'اسم الحساب غير صحيح. تأكد من طوله (الحد 120 حرفاً).';
  }
  if (error.code === 'invalid_iban') {
    return 'رقم الآيبان غير صحيح. تأكد من الصيغة الدولية.';
  }
  if (error.code === 'onboarding_incomplete') {
    return 'إعداد المنشأة غير مكتمل. أكمل الخطوات الناقصة ثم فعّل المنشأة.';
  }
  if (error.code === 'hold_expired') {
    return 'انتهت مدة تثبيت الحجز المؤقت. اطلب من الضيف اختيار تاريخ من جديد.';
  }
  if (error.code === 'not_confirmed') {
    return 'إعادة إرسال التأكيد متاحة للحجوزات المؤكدة فقط.';
  }
  if (error.code === 'not_confirmable') {
    return 'لا يمكن تأكيد هذا الحجز في حالته الحالية.';
  }
  if (error.code === 'not_cancellable') {
    return 'لا يمكن إلغاء هذا الحجز في حالته الحالية.';
  }
  if (error.code === 'invalid_booking') {
    return 'بيانات الحجز غير صحيحة. تحقق من الحقول وحاول مرة أخرى.';
  }
  if (error.code === 'invalid_unit_number') {
    return 'رقم الوحدة غير صحيح. تأكد من نوعه وألا يتجاوز 30 حرفاً.';
  }
  if (error.code === 'invalid_building_or_floor') {
    return 'المبنى أو الدور غير صحيح. تأكد من نوعه وألا يتجاوز 120 حرفاً.';
  }
  if (error.code === 'invalid_access_code') {
    return 'رمز الدخول غير صحيح. تأكد من نوعه وألا يتجاوز 100 حرف.';
  }
  if (error.code === 'invalid_wifi_network_name') {
    return 'اسم شبكة الواي فاي غير صحيح. تأكد من نوعه وألا يتجاوز 100 حرف.';
  }
  if (error.code === 'invalid_wifi_password') {
    return 'كلمة مرور الواي فاي غير صحيحة. تأكد من نوعها وألا تتجاوز 100 حرف.';
  }
  if (error.code === 'invalid_additional_entry_instructions') {
    return 'التعليمات الإضافية غير صحيحة. تأكد من نوعها وألا تتجاوز 1000 حرف.';
  }
  if (error.code === 'invalid_apartment') {
    return 'بيانات الشقة غير صحيحة. تأكد من الحقول وحاول مرة ثانية.';
  }
  if (error.code === 'apartment_blocked') {
    return 'الشقة مغلقة في أحد التواريخ المختارة. اختر تواريخ ثانية.';
  }
  if (error.code === 'in_use') {
    return 'ما يمكن الحذف لأن عليه حجوزات قادمة مرتبطة. ألغِ الحجوزات أو انقلها أولاً.';
  }
  if (error.status === 404 || error.code === 'not_found') {
    return 'العنصر المطلوب غير موجود. حدّث الصفحة وحاول مرة ثانية.';
  }
  if (
    error.status === 409 ||
    error.code === 'conflict' ||
    error.code === 'booking_conflict' ||
    error.code === 'slot_conflict'
  ) {
    return 'الشقة محجوزة في بعض التواريخ المختارة أو الحجز يتعارض مع حجز آخر. اختر تواريخ مختلفة.';
  }
  if (error.status >= 500) {
    return 'صار خطأ في محرك صاحي للشقق. حاول مرة ثانية بعد قليل.';
  }
  return 'تعذّر إكمال الطلب. حاول مرة ثانية.';
}
