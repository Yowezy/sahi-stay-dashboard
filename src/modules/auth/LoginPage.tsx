import { useState, type FormEvent } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { FormField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { toArabicErrorMessage } from '../../data';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('أدخل البريد الإلكتروني وكلمة المرور.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (caught) {
      setError(toArabicErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="auth-screen flex min-h-dvh items-center justify-center bg-muted/40 px-4 py-10"
      dir="rtl"
    >
      <Card className="auth-card w-full max-w-sm gap-5 p-5 sm:p-6">
        <header className="auth-head flex flex-col items-center gap-2 text-center">
          <img
            className="auth-logo h-auto w-[150px]"
            src="/sahi-logo.svg"
            alt="صاحي للشقق"
            width={217}
            height={77}
          />
          <h1 className="auth-title mt-1 font-heading text-xl font-bold">تسجيل الدخول</h1>
          <p className="auth-sub text-[11px] leading-5 text-muted-foreground">
            لوحة إدارة الشقق — ادخل ببيانات حسابك في صاحي للشقق.
          </p>
        </header>

        <form className="auth-form flex flex-col gap-3" noValidate onSubmit={handleSubmit}>
          {error ? (
            <p
              className="auth-error flex items-start gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-[11px] font-medium text-destructive"
              role="alert"
            >
              <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </p>
          ) : null}

          <FormField id="login-email" label="البريد الإلكتروني" required>
            <Input
              id="login-email"
              type="email"
              className="ltr"
              dir="ltr"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@sahistay.sa"
              autoComplete="username"
              inputMode="email"
              required
            />
          </FormField>

          <FormField id="login-password" label="كلمة المرور" required>
            <Input
              id="login-password"
              type="password"
              className="ltr"
              dir="ltr"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </FormField>

          <Button type="submit" className="auth-submit mt-1 w-full" disabled={submitting}>
            {submitting ? 'جاري الدخول…' : 'دخول لوحة صاحي للشقق'}
          </Button>
        </form>

        <p className="auth-foot text-center text-[10px] text-muted-foreground">
          الجلسة تنتهي تلقائياً عند إغلاق التبويب.
        </p>
      </Card>
    </div>
  );
}
