import { RiErrorWarningLine } from '@remixicon/react';
import { Alert, AlertDescription } from './ui/alert';

export const OWNER_ONLY_TITLE = 'تعديل البيانات متاح لصاحب حساب المنشأة فقط';

/** Shown to reception accounts, which can view but not edit stay data. */
export function ReadOnlyNotice() {
  return (
    <Alert className="readonly-notice border-amber-200 bg-amber-50/70 text-amber-950" role="note">
      <RiErrorWarningLine className="size-4" />
      <AlertDescription className="text-current">
        حساب الاستقبال للعرض فقط. تعديل الشقق والمنسقين والحجوزات وإعدادات المنشأة متاح لصاحب
        الحساب.
      </AlertDescription>
    </Alert>
  );
}
