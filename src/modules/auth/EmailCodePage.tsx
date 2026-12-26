import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { FormField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { isApiError } from '../../data/api/errors';
import { formatNumber } from '../../shared/format';
import { AuthScreen } from './AuthScreen';
import { toArabicAuthError } from './authErrors';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SECONDS = 60;

function isValidEmail(value: string): boolean {
  const email = value.trim();
  return email.length > 0 && email.length <= 254 && EMAIL_PATTERN.test(email);
}

export function EmailCodePage({ onBack }: { onBack: () => void }) {
  const { sendEmailCode, verifyEmailCode } = useAuth();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sentTo, setSentTo] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timeout = window.setTimeout(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [cooldown]);

  async function requestCode(targetEmail: string, mode: 'initial' | 'resend') {
    setError('');
    setSending(true);
    try {
      await sendEmailCode(targetEmail);
      setSentTo(targetEmail);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep('code');
      if (mode === 'resend') {
        setCode('');
        setCodeError('');
      }
    } catch (caught) {
      setError(toArabicAuthError(caught));
      if (isApiError(caught) && caught.status === 429) {
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleSendEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError('');
    setError('');
    const target = email.trim();
    if (!isValidEmail(target)) {
      setEmailError('أدخل بريداً إلكترونياً صحيحاً.');
      document.getElementById('email-code-address')?.focus();
      return;
    }
    setEmail(target);
    await requestCode(target, 'initial');
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCodeError('');
    setError('');
    if (!/^\d{6}$/.test(code)) {
      setCodeError('أدخل رمز التحقق المكوّن من 6 أرقام.');
      document.getElementById('email-code-otp')?.focus();
      return;
    }
    setVerifying(true);
    try {
      await verifyEmailCode(email, code);
    } catch (caught) {
      setError(toArabicAuthError(caught));
      setVerifying(false);
    }
  }

  return (
    <AuthScreen
      title="الدخول برمز البريد الإلكتروني"
      subtitle="أرسل رمز تحقق مكوّن من 6 أرقام إلى بريدك الإلكتروني، ثم أدخله لإكمال الدخول."
    >
      {error ? (
        <p
          className="auth-error flex items-start gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
          role="alert"
        >
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}

      {step === 'email' ? (
        <form className="auth-form flex flex-col gap-3" noValidate onSubmit={handleSendEmail}>
          <FormField id="email-code-address" label="البريد الإلكتروني" required error={emailError}>
            <Input
              id="email-code-address"
              type="email"
              className="ltr"
              dir="ltr"
              value={email}
              onChange={(event) => {
                const nextEmail = event.target.value;
                setEmail(nextEmail);
                if (nextEmail.trim() !== sentTo) setCooldown(0);
                if (emailError) setEmailError('');
              }}
              placeholder="name@sahistay.sa"
              autoComplete="email"
              inputMode="email"
              maxLength={254}
              disabled={sending}
              required
            />
          </FormField>
          <Button type="submit" className="auth-submit mt-1 w-full" disabled={sending || cooldown > 0}>
            {sending
              ? 'جاري إرسال الرمز…'
              : cooldown > 0
                ? `إعادة الإرسال بعد ${formatNumber(cooldown)} ثانية`
                : 'إرسال رمز التحقق'}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={onBack} disabled={sending}>
            العودة لتسجيل الدخول
          </Button>
        </form>
      ) : (
        <div className="auth-form flex flex-col gap-3">
          <p className="text-xs leading-5 text-muted-foreground" role="status">
            أرسلنا رمز تحقق مكوّن من 6 أرقام إلى{' '}
            <strong className="font-semibold text-foreground" dir="ltr">
              {sentTo}
            </strong>
            . الرمز صالح لمدة 5 دقائق ومخصص لهذا البريد فقط.
          </p>
          <form className="flex flex-col gap-3" noValidate onSubmit={handleVerify}>
            <FormField
              id="email-code-otp"
              label="رمز التحقق"
              required
              error={codeError}
              hint="6 أرقام من رسالة البريد الإلكتروني."
            >
              <Input
                id="email-code-otp"
                type="text"
                className="ltr text-center text-base font-semibold tracking-[0.35em]"
                dir="ltr"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
                  if (codeError) setCodeError('');
                }}
                placeholder="------"
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={6}
                disabled={verifying}
                required
              />
            </FormField>
            <Button type="submit" className="auth-submit w-full" disabled={verifying || sending}>
              {verifying ? 'جاري التحقق…' : 'تحقق ودخول'}
            </Button>
          </form>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => void requestCode(email, 'resend')}
            disabled={sending || verifying || cooldown > 0}
          >
            {cooldown > 0
              ? `إعادة الإرسال بعد ${formatNumber(cooldown)} ثانية`
              : sending
                ? 'جاري إرسال الرمز…'
                : 'إعادة إرسال الرمز'}
          </Button>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => {
                setStep('email');
                setCode('');
                setCodeError('');
                setError('');
              }}
              disabled={sending || verifying}
            >
              استخدام بريد آخر
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={onBack} disabled={verifying}>
              العودة لتسجيل الدخول
            </Button>
          </div>
        </div>
      )}
    </AuthScreen>
  );
}
