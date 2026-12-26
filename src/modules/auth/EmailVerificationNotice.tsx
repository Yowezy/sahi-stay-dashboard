import { useAuth } from '../../app/AuthProvider';
import { Button } from '../../components/ui/button';
import { AuthScreen } from './AuthScreen';

export function EmailVerificationNotice() {
  const { logout, user } = useAuth();
  return (
    <AuthScreen
      title="تحقق من بريدك الإلكتروني"
      subtitle="لازم يكون بريدك الإلكتروني موثّقاً عبر Google أو رمز البريد الإلكتروني قبل إنشاء منشأة أو قبول دعوة."
    >
      {user?.email ? (
        <p className="auth-foot text-center text-xs text-muted-foreground" dir="ltr">
          {user.email}
        </p>
      ) : null}
      <Button type="button" className="w-full" onClick={() => void logout()}>
        تسجيل الخروج
      </Button>
    </AuthScreen>
  );
}
