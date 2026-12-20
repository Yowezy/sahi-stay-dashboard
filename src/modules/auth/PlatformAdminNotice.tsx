import { useAuth } from '../../app/AuthProvider';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';

/** Platform admin accounts belong to a separate product; this dashboard is for stay accounts only. */
export function PlatformAdminNotice() {
  const { logout } = useAuth();

  return (
    <div
      className="auth-screen flex min-h-dvh items-center justify-center bg-muted/40 px-4 py-10"
      dir="rtl"
    >
      <Card className="auth-card w-full max-w-sm gap-5 p-5 sm:p-6" role="alert">
        <header className="auth-head flex flex-col items-center gap-2 text-center">
          <img
            className="auth-logo h-auto w-[150px]"
            src="/sahi-logo.svg"
            alt="صاحي للشقق"
            width={217}
            height={77}
          />
          <h1 className="auth-title mt-1 font-heading text-xl font-bold">
            هذا الحساب ليس حساب منشأة
          </h1>
          <p className="auth-sub text-[11px] leading-5 text-muted-foreground">
            حساب إدارة المنصة ما يدخل لوحة صاحي للشقق. لوحة إدارة المنصة منتج منفصل.
          </p>
        </header>
        <div className="info-strip flex items-start gap-2.5 border border-border bg-muted/40 px-3 py-2.5 text-[11px] leading-5">
          <Icon name="warning" size={17} className="mt-0.5 shrink-0 text-muted-foreground" />
          <p>سجّل الخروج واستخدم حساب المنشأة (مالك أو استقبال) عشان تكمل.</p>
        </div>
        <Button type="button" className="auth-submit w-full" onClick={logout}>
          تسجيل الخروج
        </Button>
      </Card>
    </div>
  );
}
