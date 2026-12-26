import { isApiError } from '../../data/api/errors';

function normalizedCode(error: unknown): string {
  return isApiError(error) ? error.code.toLowerCase() : '';
}

function normalizedStatus(error: unknown): number {
  return isApiError(error) ? error.status : 0;
}

/** Arabic auth/invitation/member errors; never echoes submitted emails, codes, or tokens. */
export function toArabicAuthError(error: unknown): string {
  const code = normalizedCode(error);
  const status = normalizedStatus(error);

  if (code === 'network') {
    return 'تعذّر الاتصال بمحرك صاحي للشقق. تحقق من الاتصال وحاول مرة ثانية.';
  }
  if (status === 429 || code === 'too_many_requests') {
    return 'طلبات كثيرة خلال وقت قصير. انتظر دقيقة وحاول مرة ثانية.';
  }
  if (code === 'invalid_email') {
    return 'البريد الإلكتروني غير صحيح. تأكد من كتابته وحاول مرة ثانية.';
  }
  if (code === 'email_not_configured' || code === 'auth_email_not_configured') {
    return 'خدمة إرسال البريد غير مفعّلة حالياً. تواصل مع فريق صاحي للشقق.';
  }
  if (code === 'otp_expired') {
    return 'انتهت صلاحية رمز التحقق. اطلب رمزاً جديداً.';
  }
  if (code === 'invalid_otp') {
    return 'رمز التحقق غير صحيح. تأكد من الأرقام الستة وحاول مرة ثانية.';
  }
  if (code === 'too_many_attempts') {
    return 'محاولات خاطئة كثيرة لهذا الرمز. اطلب رمزاً جديداً.';
  }
  if (
    code === 'email_verification_required' ||
    code === 'email_verification_required_before_accepting_or_rejecting_invitation' ||
    code === 'email_verification_required_for_invitation' ||
    code === 'email_not_verified'
  ) {
    return 'لازم يكون بريدك الإلكتروني موثّقاً أول. تحقق منه عبر Google أو رمز البريد الإلكتروني.';
  }
  if (code === 'provider_not_found') {
    return 'تسجيل الدخول عبر Google غير مفعّل حالياً. استخدم رمز البريد الإلكتروني.';
  }
  if (code === 'google_email_unverified') {
    return 'بريد حساب Google غير موثّق. استخدم حساباً بريده موثّق.';
  }
  if (code === 'google_email_mismatch') {
    return 'بريد حساب Google غير مطابق للحساب المطلوب. جرّب حساباً ثانياً.';
  }
  if (code === 'invalid_company_name') {
    return 'اسم المنشأة مطلوب، والحد الأقصى 120 حرفاً.';
  }
  if (code === 'invalid_sector') {
    return 'اختر قطاع المنشأة: شقق مفروشة أو عيادة.';
  }
  if (code === 'invalid_slug' || code === 'slug_taken') {
    return 'عنوان المنشأة مستخدم. جرّب اسماً ثانياً.';
  }
  if (code === 'organization_create_failed') {
    return 'تعذّر إنشاء المنشأة. حاول مرة ثانية.';
  }
  if (code === 'invitation_not_found') {
    return 'الدعوة منتهية أو تم إلغاؤها أو استخدامها. اطلب دعوة جديدة من صاحب المنشأة.';
  }
  if (code === 'you_are_not_the_recipient_of_the_invitation') {
    return 'هذه الدعوة موجهة لبريد إلكتروني آخر. سجّل الدخول بالحساب الذي استلم الدعوة.';
  }
  if (code === 'invalid_role') {
    return 'دور الدعوة غير مدعوم. تواصل مع صاحب المنشأة.';
  }
  if (code === 'invitation_failed') {
    return 'تعذّر إرسال الدعوة. تأكد من البريد وحاول مرة ثانية.';
  }
  if (code === 'revoke_failed') {
    return 'تعذّر إلغاء وصول الاستقبال. حاول مرة ثانية.';
  }
  if (code === 'csrf_origin_mismatch') {
    return 'تعذّر التحقق من مصدر الطلب. حدّث الصفحة وحاول مرة ثانية.';
  }
  if (
    code === 'active_organization_required' ||
    code === 'no_active_organization' ||
    code === 'user_is_not_a_member_of_the_organization'
  ) {
    return 'اختر منشأة الشقق أول، أو حدّث الصفحة إذا تغيّرت عضويتك.';
  }
  if (code === 'company_created_refresh_failed') {
    return 'تم إنشاء المنشأة، لكن تعذّر تحديث الحساب الآن. حدّث الصفحة قبل إعادة المحاولة حتى لا تتكرر المنشأة.';
  }
  if (code === 'invitation_accepted_refresh_failed') {
    return 'تم قبول الدعوة، لكن تعذّر تحديث الحساب الآن. حدّث الصفحة قبل إعادة المحاولة.';
  }
  if (code === 'session_not_fresh') {
    return 'لازم تسجّل الدخول من جديد قبل إدارة الجلسات.';
  }
  if (status === 401 || code === 'unauthorized') {
    return 'انتهت جلسة الدخول. سجّل الدخول من جديد.';
  }
  if (status === 403 || code === 'forbidden') {
    return 'ما عندك صلاحية لهذا الإجراء.';
  }
  if (status === 404 || code === 'not_found') {
    return 'العضو غير موجود أو تمت إزالته. حدّث الصفحة وحاول مرة ثانية.';
  }
  if (status >= 500) {
    return 'صار خطأ في محرك صاحي للشقق. حاول مرة ثانية بعد قليل.';
  }
  return 'تعذّر إكمال الطلب. حاول مرة ثانية.';
}

export function oauthCallbackErrorFromLocation(): string {
  const search = new URLSearchParams(window.location.search);
  const hashQuery = window.location.hash.split('?')[1] ?? '';
  const hash = new URLSearchParams(hashQuery);
  const raw =
    search.get('error') ??
    hash.get('error') ??
    '';
  if (!raw) return '';
  const code = raw.trim().toLowerCase();
  if (code === 'google_email_unverified') {
    return 'بريد حساب Google غير موثّق. استخدم حساباً بريده موثّق.';
  }
  if (code === 'google_email_mismatch') {
    return 'بريد حساب Google غير مطابق للحساب المطلوب. جرّب حساباً ثانياً.';
  }
  if (code === 'email_not_verified') {
    return 'لازم يكون بريدك الإلكتروني موثّقاً أول.';
  }
  if (code === 'access_denied') {
    return 'تم إلغاء تسجيل الدخول عبر Google.';
  }
  return 'تعذّر إكمال تسجيل الدخول عبر Google. حاول مرة ثانية.';
}
