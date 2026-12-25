import { useState } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/button';
import { Separator } from '../../components/ui/separator';
import { AuthScreen } from './AuthScreen';
import { oauthCallbackErrorFromLocation, toArabicAuthError } from './authErrors';

export function LoginPage({ onEmailCode }: { onEmailCode: () => void }) {
  const { loginWithGoogle, bootError } = useAuth();
  const [error, setError] = useState(() => oauthCallbackErrorFromLocation());
  const [googleBusy, setGoogleBusy] = useState(false);
  const shownError = error || bootError;

  async function handleGoogle() {
    setError('');
    setGoogleBusy(true);
    try {
      const url = await loginWithGoogle();
      window.location.assign(url);
    } catch (caught) {
      setError(toArabicAuthError(caught));
      setGoogleBusy(false);
    }
  }

  return (
    <AuthScreen
      title="تسجيل الدخول"
      subtitle="ادخل إلى لوحة صاحي للشقق عبر Google أو رمز البريد الإلكتروني. ما فيه تسجيل بكلمة مرور."
    >
      {shownError ? (
        <p
          className="auth-error flex items-start gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
          role="alert"
        >
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          <span>{shownError}</span>
        </p>
      ) : null}

      <div className="auth-form flex flex-col gap-3">
        <Button
          type="button"
          className="auth-submit w-full"
          onClick={() => void handleGoogle()}
          disabled={googleBusy}
        >
          <Icon name="google" size={18} />
          {googleBusy ? 'جاري التحويل إلى Google…' : 'المتابعة باستخدام Google'}
        </Button>

        <div className="auth-divider flex items-center gap-3" aria-hidden="true">
          <Separator className="flex-1" />
          <span className="text-xs text-muted-foreground">أو</span>
          <Separator className="flex-1" />
        </div>

        <Button type="button" variant="outline" className="w-full" onClick={onEmailCode}>
          <Icon name="mail" size={18} />
          المتابعة برمز البريد الإلكتروني
        </Button>
      </div>

      <p className="auth-foot text-center text-xs text-muted-foreground">
        الحسابات الجديدة تُنشأ عبر بريد Google موثّق أو رمز بريد إلكتروني موثّق فقط.
      </p>
    </AuthScreen>
  );
}
