import { useEffect, useState } from 'react';
import { useAuth } from '../../app/AuthProvider';
import { navigateHash } from '../../app/useHashRoute';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/button';
import { isApiError } from '../../data/api/errors';
import type { ApiInvitation } from '../../data/api/types';
import { riyadhDateFromIso } from '../../data/time';
import { formatDateAr } from '../../shared/format';
import { AuthScreen } from './AuthScreen';
import { membershipRoleLabel } from './authCopy';
import { toArabicAuthError } from './authErrors';

type InvitationState = 'loading' | 'ready' | 'wrong-email' | 'unavailable' | 'error';

function invitationErrorState(error: unknown): InvitationState | null {
  if (!isApiError(error)) return null;
  const code = error.code.toLowerCase();
  if (code === 'you_are_not_the_recipient_of_the_invitation') return 'wrong-email';
  if (code === 'invitation_not_found') return 'unavailable';
  return null;
}

export function InvitationAcceptancePage({ invitationId }: { invitationId: string }) {
  const auth = useAuth();
  const [state, setState] = useState<InvitationState>('loading');
  const [invitation, setInvitation] = useState<ApiInvitation | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    setLoadError('');
    auth
      .getInvitation(invitationId)
      .then((loaded) => {
        if (cancelled) return;
        setInvitation(loaded);
        setState('ready');
      })
      .catch((caught) => {
        if (cancelled) return;
        const mapped = invitationErrorState(caught);
        if (mapped) {
          setState(mapped);
          return;
        }
        setState('error');
        setLoadError(toArabicAuthError(caught));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationId, reloadKey]);

  async function handleAccept() {
    if (accepting || declining) return;
    setActionError('');
    setAccepting(true);
    try {
      await auth.acceptInvitation(invitationId);
      setAccepted(true);
      navigateHash('/today');
    } catch (caught) {
      const mapped = invitationErrorState(caught);
      if (mapped) {
        setState(mapped);
      } else {
        setActionError(toArabicAuthError(caught));
      }
      setAccepting(false);
    }
  }

  async function handleDecline() {
    if (accepting || declining) return;
    setActionError('');
    setDeclining(true);
    try {
      await auth.rejectInvitation(invitationId);
      setConfirmDecline(false);
      setDeclined(true);
    } catch (caught) {
      const mapped = invitationErrorState(caught);
      setConfirmDecline(false);
      if (mapped) {
        setState(mapped);
      } else {
        setActionError(toArabicAuthError(caught));
      }
    } finally {
      setDeclining(false);
    }
  }

  if (accepted) {
    return (
      <AuthScreen title="تم قبول الدعوة" subtitle="تمت إضافتك إلى المنشأة. جاري فتح لوحة التحكم…">
        <LoadingState label="جاري فتح لوحة التحكم…" />
      </AuthScreen>
    );
  }

  if (declined) {
    return (
      <AuthScreen title="تم رفض الدعوة" subtitle="تم تسجيل رفضك للدعوة، وما تمت إضافتك إلى المنشأة.">
        <Button type="button" className="w-full" onClick={() => navigateHash('/today')}>
          المتابعة
        </Button>
      </AuthScreen>
    );
  }

  if (state === 'loading') {
    return (
      <AuthScreen title="قبول الدعوة" subtitle="جاري التحقق من الدعوة…">
        <LoadingState label="جاري التحقق من الدعوة…" />
      </AuthScreen>
    );
  }

  if (state === 'wrong-email') {
    return (
      <AuthScreen
        title="الدعوة لحساب آخر"
        subtitle="هذه الدعوة موجهة لبريد إلكتروني غير بريد حسابك الحالي."
      >
        <div className="info-strip flex items-start gap-2.5 border border-border bg-muted/40 px-3 py-2.5 text-xs leading-6" role="alert">
          <Icon name="warning" size={17} className="mt-0.5 shrink-0 text-muted-foreground" />
          <p>هذه الدعوة موجهة لبريد إلكتروني آخر. سجّل الخروج ثم ادخل بالبريد الذي استلم الدعوة، أو اطلب من صاحب المنشأة دعوة جديدة لبريدك.</p>
        </div>
        <Button type="button" variant="outline" className="w-full" onClick={() => void auth.logout()}>
          تسجيل الخروج واستخدام حساب آخر
        </Button>
      </AuthScreen>
    );
  }

  if (state === 'unavailable') {
    return (
      <AuthScreen
        title="الدعوة منتهية أو غير صالحة"
        subtitle="انتهت صلاحية الدعوة أو تم إلغاؤها أو استخدامها سابقاً."
      >
        <div className="info-strip flex items-start gap-2.5 border border-border bg-muted/40 px-3 py-2.5 text-xs leading-6" role="alert">
          <Icon name="warning" size={17} className="mt-0.5 shrink-0 text-muted-foreground" />
          <p>انتهت صلاحية الدعوة أو تم إلغاؤها أو استخدامها سابقاً. اطلب دعوة جديدة من صاحب المنشأة إذا ما زلت بحاجة للانضمام.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Button type="button" className="w-full" onClick={() => navigateHash('/today')}>
            المتابعة
          </Button>
          <Button type="button" variant="outline" className="w-full" onClick={() => void auth.logout()}>
            تسجيل الخروج
          </Button>
        </div>
      </AuthScreen>
    );
  }

  if (state === 'error' || !invitation) {
    return (
      <AuthScreen title="تعذّر تحميل الدعوة" subtitle="ما قدرنا نجيب تفاصيل الدعوة الحين.">
        {loadError ? (
          <p
            className="auth-error flex items-start gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
            role="alert"
          >
            <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
            <span>{loadError}</span>
          </p>
        ) : null}
        <Button type="button" className="w-full" onClick={() => setReloadKey((key) => key + 1)}>
          إعادة المحاولة
        </Button>
        <Button type="button" variant="outline" className="w-full" onClick={() => navigateHash('/today')}>
          العودة
        </Button>
      </AuthScreen>
    );
  }

  const expiryDate = riyadhDateFromIso(invitation.expiresAt);
  return (
    <AuthScreen
      title="قبول الدعوة"
      subtitle="تمت دعوتك للانضمام إلى منشأة في صاحي. راجع التفاصيل ثم اقبل أو ارفض."
    >
      {actionError ? (
        <p
          className="auth-error flex items-start gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
          role="alert"
        >
          <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
          <span>{actionError}</span>
        </p>
      ) : null}

      <dl className="info-strip flex flex-col gap-2 border border-border bg-muted/40 px-3.5 py-3 text-xs">
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-muted-foreground">المنشأة</dt>
          <dd className="min-w-0 break-words text-end font-semibold">{invitation.organizationName}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-muted-foreground">الدور</dt>
          <dd className="font-semibold">{membershipRoleLabel(invitation.role)}</dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="shrink-0 text-muted-foreground">البريد المدعو</dt>
          <dd className="min-w-0 break-all font-semibold" dir="ltr">{invitation.email}</dd>
        </div>
        {expiryDate ? (
          <div className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-muted-foreground">تنتهي الدعوة</dt>
            <dd className="text-end font-semibold">{formatDateAr(expiryDate)}</dd>
          </div>
        ) : null}
      </dl>

      <div className="flex flex-col gap-2">
        <Button type="button" className="auth-submit w-full" onClick={() => void handleAccept()} disabled={accepting || declining}>
          {accepting ? 'جاري قبول الدعوة…' : 'قبول الدعوة'}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => setConfirmDecline(true)}
          disabled={accepting || declining}
        >
          رفض الدعوة
        </Button>
      </div>

      <ConfirmDialog
        open={confirmDecline}
        title="رفض الدعوة"
        message={`هل تريد رفض دعوة الانضمام إلى ${invitation.organizationName}؟ لا يمكن التراجع عن الرفض.`}
        confirmLabel="رفض الدعوة"
        cancelLabel="إلغاء"
        tone="danger"
        busy={declining}
        onConfirm={() => void handleDecline()}
        onClose={() => setConfirmDecline(false)}
      />
    </AuthScreen>
  );
}
