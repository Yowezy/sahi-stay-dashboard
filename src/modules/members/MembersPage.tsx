import { useEffect, useState, type FormEvent } from 'react';
import { useAuthOptional } from '../../app/AuthProvider';
import { useToast } from '../../app/ToastProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { FormField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import type { ApiMember } from '../../data/api/types';
import { membershipRoleLabel } from '../auth/authCopy';
import { toArabicAuthError } from '../auth/authErrors';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function MembersPage() {
  const auth = useAuthOptional();
  const { toast } = useToast();
  const [members, setMembers] = useState<ApiMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [inviting, setInviting] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ApiMember | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState('');

  useEffect(() => {
    if (!auth) return;
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    auth
      .listMembers()
      .then((rows) => {
        if (cancelled) return;
        setMembers(rows);
        setLoading(false);
      })
      .catch((caught) => {
        if (cancelled) return;
        setLoadError(toArabicAuthError(caught));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [auth, reloadKey]);

  if (!auth) {
    return (
      <div className="page flex flex-col gap-5">
        <PageHeader
          eyebrow="فريق المنشأة"
          title="الأعضاء"
          description="دعوة موظفي الاستقبال وإدارة أدوارهم وإلغاء الوصول."
        />
        <Card>
          <CardContent>
            <EmptyState
              icon="coordinators"
              title="إدارة الأعضاء"
              description="إدارة الأعضاء متاحة بعد تسجيل الدخول إلى محرك صاحي للشقق."
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (auth.role !== 'owner') {
    return (
      <div className="page flex flex-col gap-5">
        <PageHeader
          eyebrow="فريق المنشأة"
          title="الأعضاء"
          description="دعوة موظفي الاستقبال وإدارة أدوارهم وإلغاء الوصول."
        />
        <Card>
          <CardContent>
            <EmptyState
              icon="coordinators"
              title="غير متاح"
              description="إدارة الأعضاء متاحة لصاحب المنشأة فقط."
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || inviting) return;
    setInviteError('');
    setInviteSuccess('');
    const target = email.trim();
    if (!target || target.length > 254 || !EMAIL_PATTERN.test(target)) {
      setEmailError('أدخل بريداً إلكترونياً صحيحاً.');
      document.getElementById('member-invite-email')?.focus();
      return;
    }
    setEmailError('');
    setInviting(true);
    try {
      await auth.inviteMember(target);
      setEmail('');
      setInviteSuccess(`تم إرسال دعوة الاستقبال إلى ${target}.`);
      toast(`تم إرسال دعوة الاستقبال إلى ${target}.`);
    } catch (caught) {
      setInviteError(toArabicAuthError(caught));
    } finally {
      setInviting(false);
    }
  }

  async function handleRevoke() {
    if (!auth || !revokeTarget || revoking) return;
    setRevoking(true);
    setRevokeError('');
    try {
      await auth.revokeMember(revokeTarget.id);
      const label = revokeTarget.name || revokeTarget.email;
      setRevokeTarget(null);
      setRevokeError('');
      toast(`تم إلغاء وصول ${label}.`);
      setReloadKey((key) => key + 1);
    } catch (caught) {
      setRevokeError(toArabicAuthError(caught));
    } finally {
      setRevoking(false);
    }
  }

  async function handleRevokeSessions(member: ApiMember) {
    if (!auth) return;
    try {
      await auth.revokeMemberSessions(member.id);
      toast(`تم إنهاء جلسات ${member.name || member.email}.`);
    } catch (caught) {
      toast(toArabicAuthError(caught), 'error');
    }
  }

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="فريق المنشأة"
        title="الأعضاء"
        description="دعوة موظفي الاستقبال وإدارة أدوارهم وإلغاء الوصول."
      />

      <Card>
        <CardHeader>
          <CardTitle>دعوة الاستقبال</CardTitle>
          <CardDescription>
            أرسل دعوة بالبريد الإلكتروني لموظف الاستقبال. الدعوة تُنشئ عضوية بدور الاستقبال فقط.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {inviteError ? (
            <p
              className="mb-3 flex items-start gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
              role="alert"
            >
              <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
              <span>{inviteError}</span>
            </p>
          ) : null}
          {inviteSuccess ? (
            <p
              className="mb-3 border border-border bg-muted/40 px-3 py-2 text-xs leading-5"
              role="status"
            >
              {inviteSuccess}
            </p>
          ) : null}
          <form className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate onSubmit={handleInvite}>
            <FormField
              id="member-invite-email"
              label="بريد موظف الاستقبال"
              required
              error={emailError}
              className="min-w-0 flex-1"
            >
              <Input
                id="member-invite-email"
                type="email"
                className="ltr"
                dir="ltr"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (emailError) setEmailError('');
                }}
                placeholder="reception@sahistay.sa"
                autoComplete="email"
                inputMode="email"
                maxLength={254}
                disabled={inviting}
                required
              />
            </FormField>
            <Button type="submit" className="shrink-0 sm:mt-[1.375rem]" disabled={inviting}>
              {inviting ? 'جاري إرسال الدعوة…' : 'إرسال الدعوة'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>أعضاء المنشأة</CardTitle>
          <CardDescription>قائمة الأعضاء وأدوارهم الحالية في هذه المنشأة.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingState label="جاري تحميل الأعضاء…" />
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={() => setReloadKey((key) => key + 1)} />
          ) : members.length === 0 ? (
            <EmptyState
              icon="coordinators"
              title="ما فيه أعضاء"
              description="ما ظهر أي عضو في هذه المنشأة بعد."
            />
          ) : (
            <ul className="flex flex-col" role="list" aria-label="أعضاء المنشأة">
              {members.map((member) => (
                <li
                  key={member.id}
                  className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b py-3 last:border-b-0"
                >
                  <div className="min-w-0">
                    <strong className="block break-words text-sm font-semibold">
                      {member.name || member.email}
                    </strong>
                    {member.name && member.name !== member.email ? (
                      <span className="block break-all text-xs text-muted-foreground" dir="ltr">
                        {member.email}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{membershipRoleLabel(member.role)}</Badge>
                    {member.userId === auth.user?.id ? (
                      <Badge variant="secondary">أنت</Badge>
                    ) : null}
                    {member.role === 'reception' ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void handleRevokeSessions(member)}
                        >
                          إنهاء جلساته
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          onClick={() => {
                            setRevokeError('');
                            setRevokeTarget(member);
                          }}
                        >
                          إلغاء الوصول
                        </Button>
                      </>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={revokeTarget !== null}
        title="إلغاء وصول الاستقبال"
        message={
          revokeTarget ? (
            <span>
              سيتم إلغاء عضوية <strong>{revokeTarget.name || revokeTarget.email}</strong>{revokeTarget.name && revokeTarget.name !== revokeTarget.email ? ` (${revokeTarget.email})` : ''} وإيقاف وصوله إلى المنشأة فوراً.
            </span>
          ) : (
            ''
          )
        }
        confirmLabel="إلغاء الوصول"
        cancelLabel="إلغاء"
        tone="danger"
        busy={revoking}
        error={revokeError}
        onConfirm={() => void handleRevoke()}
        onClose={() => {
          if (!revoking) {
            setRevokeTarget(null);
            setRevokeError('');
          }
        }}
      />
    </div>
  );
}
