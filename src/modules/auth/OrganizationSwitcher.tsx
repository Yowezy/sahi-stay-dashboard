import { useState } from 'react';
import { useAuthOptional } from '../../app/AuthProvider';
import { NativeSelect, NativeSelectOption } from '../../components/ui/native-select';
import { cn } from '@/lib/utils';
import { toArabicAuthError } from './authErrors';

export function OrganizationSwitcher({
  idPrefix,
  compact = false,
}: {
  idPrefix: string;
  compact?: boolean;
}) {
  const auth = useAuthOptional();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!auth || auth.organizations.length <= 1) return null;

  const selectId = `${idPrefix}-organization`;

  async function handleChange(organizationId: string) {
    if (!auth || busy || !organizationId) return;
    if (organizationId === auth.activeOrganizationId) return;
    setError('');
    setBusy(true);
    try {
      await auth.switchOrganization(organizationId);
    } catch (caught) {
      setError(toArabicAuthError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn('org-switcher flex min-w-0 flex-col gap-1', compact && 'max-w-[42vw]')}>
      {!compact ? (
        <label htmlFor={selectId} className="text-xs font-medium text-muted-foreground">
          تبديل المنشأة
        </label>
      ) : null}
      <NativeSelect
        id={selectId}
        aria-label="تبديل المنشأة"
        className={compact ? 'w-36 max-w-[42vw]' : 'w-full'}
        value={auth.activeOrganizationId ?? ''}
        onChange={(event) => void handleChange(event.target.value)}
        disabled={busy}
      >
        {auth.activeOrganizationId ? null : (
          <NativeSelectOption value="" disabled>
            اختر المنشأة
          </NativeSelectOption>
        )}
        {auth.organizations.map((organization) => (
          <NativeSelectOption key={organization.id} value={organization.id}>
            {organization.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {error ? (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
