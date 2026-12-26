import { Icon } from '../../components/Icon';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { AuthScreen } from '../auth/AuthScreen';

/**
 * Reception view while the owner has not finished onboarding: the dashboard
 * stays closed, and the only action is signing out.
 */
export function OnboardingWaitingScreen({ onLogout }: { onLogout: () => void }) {
  return (
    <AuthScreen
      title="إعداد المنشأة غير مكتمل"
      subtitle="اللوحة تفتح بعد ما يكمل صاحب الحساب خطوات الإعداد ويفعّل المنشأة."
      className="max-w-md"
    >
      <Alert role="status">
        <Icon name="clock" size={16} />
        <AlertTitle>بانتظار صاحب الحساب</AlertTitle>
        <AlertDescription className="text-current">
          تواصل مع صاحب الحساب عشان يكمل إعداد الشقة والدفع وربط واتساب، ثم سجّل دخولك من
          جديد.
        </AlertDescription>
      </Alert>
      <Button type="button" variant="outline" className="w-full" onClick={onLogout}>
        تسجيل الخروج
      </Button>
    </AuthScreen>
  );
}

/** Fail-closed gate error: no dashboard entry until the status check succeeds. */
export function OnboardingErrorScreen({
  message,
  onRetry,
  onLogout,
}: {
  message: string;
  onRetry: () => void;
  onLogout: () => void;
}) {
  return (
    <AuthScreen
      title="تعذّر التحقق من إعداد المنشأة"
      subtitle="ما قدرنا نتأكد أن إعداد المنشأة مكتمل، فاللوحة ما فتحت بعد."
      className="max-w-md"
    >
      <Alert variant="destructive" role="alert">
        <Icon name="warning" size={16} />
        <AlertDescription className="text-current">{message}</AlertDescription>
      </Alert>
      <Button type="button" className="auth-submit w-full" onClick={onRetry}>
        إعادة المحاولة
      </Button>
      <Button type="button" variant="outline" className="w-full" onClick={onLogout}>
        تسجيل الخروج
      </Button>
    </AuthScreen>
  );
}
