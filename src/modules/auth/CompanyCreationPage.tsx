import { useState, type FormEvent } from 'react';
import { useAuth, type AuthSector } from '../../app/AuthProvider';
import { FormField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { RadioGroup, RadioGroupItem } from '../../components/ui/radio-group';
import { AuthScreen } from './AuthScreen';
import { toArabicAuthError } from './authErrors';

const SECTOR_OPTIONS: Array<{
  value: AuthSector;
  label: string;
  description: string;
}> = [
  {
    value: 'stay',
    label: 'شقق مفروشة',
    description: 'إدارة وحدات الضيافة والحجوزات والوصول.',
  },
  {
    value: 'clinic',
    label: 'عيادة',
    description: 'إدارة المنشأة الصحية والمواعيد.',
  },
];

export function CompanyCreationPage() {
  const { user, createCompany, logout, clinicOrganizationCount } = useAuth();
  const [companyName, setCompanyName] = useState('');
  const [sector, setSector] = useState<AuthSector | ''>('');
  const [nameError, setNameError] = useState('');
  const [sectorError, setSectorError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitError('');
    const trimmedName = companyName.trim();
    let invalid = false;
    if (!trimmedName || trimmedName.length > 120) {
      setNameError('اسم المنشأة مطلوب، والحد الأقصى 120 حرفاً.');
      invalid = true;
    } else {
      setNameError('');
    }
    if (!sector) {
      setSectorError('اختر قطاع المنشأة.');
      invalid = true;
    } else {
      setSectorError('');
    }
    if (invalid || !sector) return;

    setSubmitting(true);
    try {
      await createCompany({ companyName: trimmedName, sector });
    } catch (caught) {
      setSubmitError(toArabicAuthError(caught));
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen
      title="إنشاء المنشأة"
      subtitle="تم توثيق بريدك الإلكتروني. أنشئ منشأتك للبدء."
      className="max-w-md"
    >
      {user?.email ? (
        <p className="auth-foot text-center text-xs text-muted-foreground">
          الحساب الموثّق:{' '}
          <span className="font-medium text-foreground" dir="ltr">
            {user.email}
          </span>
        </p>
      ) : null}

      {clinicOrganizationCount > 0 ? (
        <p className="auth-foot text-center text-xs leading-5 text-muted-foreground">
          عندك منشأة عيادة مرتبطة بهذا الحساب، وهي تُدار من لوحة العيادة على{' '}
          <a className="font-medium text-foreground underline" href="https://clinic.sa7i.app">
            clinic.sa7i.app
          </a>
          . أنشئ منشأة شقق هنا إذا تبغى تستخدم لوحة الشقق.
        </p>
      ) : null}

      {submitError ? (
        <p
          className="auth-error flex items-start gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
          role="alert"
        >
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          <span>{submitError}</span>
        </p>
      ) : null}

      <form className="auth-form flex flex-col gap-3" noValidate onSubmit={handleSubmit}>
        <FormField id="company-name" label="اسم المنشأة" required error={nameError}>
          <Input
            id="company-name"
            type="text"
            value={companyName}
            onChange={(event) => {
              setCompanyName(event.target.value);
              if (nameError) setNameError('');
            }}
            placeholder="مثال: شقق صاحي للضيافة"
            autoComplete="organization"
            maxLength={120}
            disabled={submitting}
            required
          />
        </FormField>

        <fieldset className="field flex min-w-0 flex-col gap-1.5">
          <legend className="field-label text-xs font-medium">
            القطاع
            <span className="req text-destructive" aria-hidden="true">*</span>
          </legend>
          <RadioGroup
            value={sector}
            onValueChange={(value) => {
              setSector(value as AuthSector);
              if (sectorError) setSectorError('');
            }}
            aria-label="القطاع"
            aria-invalid={sectorError ? true : undefined}
            aria-describedby={sectorError ? 'company-sector-error' : undefined}
            disabled={submitting}
            className="gap-2"
          >
            {SECTOR_OPTIONS.map((option) => (
              <label
                key={option.value}
                htmlFor={`company-sector-${option.value}`}
                className="check-card flex min-h-9 cursor-pointer items-start gap-2.5 border border-border bg-card px-3 py-2"
              >
                <RadioGroupItem
                  id={`company-sector-${option.value}`}
                  value={option.value}
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <strong className="block text-sm font-semibold">{option.label}</strong>
                  <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                    {option.description}
                  </span>
                </span>
              </label>
            ))}
          </RadioGroup>
          {sectorError ? (
            <p id="company-sector-error" className="field-error text-xs font-medium leading-5 text-destructive">
              {sectorError}
            </p>
          ) : null}
        </fieldset>

        <Button type="submit" className="auth-submit mt-1 w-full" disabled={submitting}>
          {submitting ? 'جاري إنشاء المنشأة…' : 'إنشاء المنشأة'}
        </Button>
        <Button type="button" variant="outline" className="w-full" onClick={() => void logout()} disabled={submitting}>
          تسجيل الخروج
        </Button>
      </form>
    </AuthScreen>
  );
}
