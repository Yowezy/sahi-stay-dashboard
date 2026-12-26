import { useState } from 'react';
import { useAuthOptional } from '../../app/AuthProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { toArabicAuthError } from '../auth/authErrors';

export function SessionsPage() {
  const auth = useAuthOptional();
  const [revokingOther, setRevokingOther] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  if (!auth) {
    return (
      <div className="page flex flex-col gap-5">
        <PageHeader
          eyebrow="الحساب والأمان"
          title="الجلسات"
          description="إدارة جلسات الدخول وتسجيل الخروج."
        />
        <Card>
          <CardContent>
            <EmptyState
              icon="account"
              title="إدارة الجلسات"
              description="إدارة الجلسات متاحة بعد تسجيل الدخول إلى محرك صاحي للشقق."
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeOrganization =
    auth.organizations.find((organization) => organization.id === auth.activeOrganizationId)?.name ??
    '—';

  async function handleRevokeOther() {
    if (!auth || revokingOther || revokingAll) return;
    setError('');
    setStatus('');
    setRevokingOther(true);
    try {
      await auth.revokeOtherSessions();
      setStatus('تم إلغاء الجلسات الأخرى. جلستك الحالية ما زالت فعّالة.');
    } catch (caught) {
      setError(toArabicAuthError(caught));
    } finally {
      setRevokingOther(false);
    }
  }

  async function handleRevokeAll() {
    if (!auth || revokingOther || revokingAll) return;
    setError('');
    setStatus('');
    setRevokingAll(true);
    try {
      await auth.revokeAllSessions();
    } catch (caught) {
      setError(toArabicAuthError(caught));
      setRevokingAll(false);
      setConfirmAll(false);
    }
  }

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="الحساب والأمان"
        title="الجلسات"
        description="إدارة جلسات الدخول وتسجيل الخروج."
      />

      <Card>
        <CardHeader>
          <CardTitle>الجلسة الحالية</CardTitle>
          <CardDescription>بيانات الحساب والمنشأة النشطة لهذه الجلسة.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-b-0">
              <dt className="text-muted-foreground">البريد الإلكتروني</dt>
              <dd className="break-all font-medium" dir="ltr">{auth.user?.email ?? '—'}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-b-0">
              <dt className="text-muted-foreground">المنشأة النشطة</dt>
              <dd className="font-medium">{activeOrganization}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted-foreground">الدور</dt>
              <dd>
                <Badge variant="outline">
                  {auth.role === 'owner'
                    ? 'صاحب المنشأة'
                    : auth.role === 'reception'
                      ? 'الاستقبال'
                      : auth.role === 'platform_admin'
                        ? 'مدير المنصة'
                        : '—'}
                </Badge>
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {error ? (
        <p
          className="flex items-start gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
          role="alert"
        >
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
      {status ? (
        <p className="border border-border bg-muted/40 px-3 py-2 text-xs leading-5" role="status">
          {status}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>إدارة الجلسات</CardTitle>
          <CardDescription>سجّل الخروج من هذا الجهاز.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="outline"
            onClick={() => void auth.logout()}
            disabled={revokingOther || revokingAll}
          >
            تسجيل الخروج
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>الحساب والأمان</CardTitle>
          <CardDescription>ألغِ جلسات الأجهزة الأخرى عند الحاجة.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              variant="ghost"
              onClick={() => void handleRevokeOther()}
              disabled={revokingOther || revokingAll}
            >
              {revokingOther ? 'جاري إلغاء الجلسات الأخرى…' : 'إلغاء الجلسات الأخرى'}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setError('');
                setConfirmAll(true);
              }}
              disabled={revokingOther || revokingAll}
            >
              إلغاء جميع الجلسات
            </Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmAll}
        title="إلغاء جميع الجلسات"
        message="سيتم تسجيل الخروج من جميع الأجهزة، بما فيها هذا الجهاز. لازم تسجّل الدخول من جديد لكل جهاز."
        confirmLabel="إلغاء جميع الجلسات"
        cancelLabel="إلغاء"
        tone="danger"
        busy={revokingAll}
        error={confirmAll ? error : ''}
        onConfirm={() => void handleRevokeAll()}
        onClose={() => {
          if (!revokingAll) setConfirmAll(false);
        }}
      />
    </div>
  );
}
