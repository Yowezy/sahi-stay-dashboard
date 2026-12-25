import { useState } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/button';
import { AuthScreen } from './AuthScreen';
import { toArabicAuthError } from './authErrors';

export function OrganizationChooserPage() {
  const { organizations, switchOrganization, logout } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function handleChoose(organizationId: string) {
    if (busyId) return;
    setError('');
    setBusyId(organizationId);
    try {
      await switchOrganization(organizationId);
    } catch (caught) {
      setError(toArabicAuthError(caught));
      setBusyId(null);
    }
  }

  return (
    <AuthScreen
      title="اختر المنشأة"
      subtitle="حسابك عضو في أكثر من منشأة. اختر المنشأة التي تريد إدارتها."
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
      <ul className="flex flex-col gap-2" role="list" aria-label="المنشآت المتاحة">
        {organizations.map((organization) => (
          <li key={organization.id}>
            <Button
              type="button"
              variant="outline"
              className="w-full justify-between"
              onClick={() => void handleChoose(organization.id)}
              disabled={busyId !== null}
            >
              <span className="truncate">{organization.name}</span>
              {busyId === organization.id ? <span className="text-xs">جاري التبديل…</span> : null}
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" className="w-full" onClick={() => void logout()} disabled={busyId !== null}>
        تسجيل الخروج
      </Button>
    </AuthScreen>
  );
}
