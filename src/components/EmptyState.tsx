import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { RiErrorWarningLine } from '@remixicon/react';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({ icon, title, description, action, compact = false }: EmptyStateProps) {
  return (
    <div
      className={`empty-state flex flex-col items-center justify-center gap-2 text-center ${
        compact ? 'px-3 py-6' : 'px-4 py-10'
      }`}
    >
      <span
        className="empty-icon grid size-10 place-items-center bg-muted text-muted-foreground"
        aria-hidden="true"
      >
        <Icon name={icon} size={22} />
      </span>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="max-w-sm text-xs leading-6 text-muted-foreground">{description}</p>
      {action ? <div className="empty-action mt-2">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label = 'جاري التحميل…' }: { label?: string }) {
  return (
    <div
      className="flex min-h-28 items-center justify-center gap-2 border bg-card p-6 text-xs text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <span className="flex items-center gap-1" aria-hidden="true">
        <span className="size-1.5 animate-pulse bg-foreground/60" />
        <span className="size-1.5 animate-pulse bg-foreground/40 [animation-delay:150ms]" />
        <span className="size-1.5 animate-pulse bg-foreground/20 [animation-delay:300ms]" />
      </span>
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({
  onRetry,
  message = 'تعذّر تحميل البيانات. حاول مرة ثانية.',
}: {
  onRetry?: () => void;
  message?: string;
}) {
  return (
    <Alert variant="destructive" className="state-card state-error items-center border-destructive/30 bg-destructive/5 p-4">
      <RiErrorWarningLine className="size-4" />
      <AlertTitle className="sr-only">خطأ في تحميل البيانات</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-xs text-destructive">
        <span>{message}</span>
        {onRetry ? (
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            إعادة المحاولة
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

export function EmptyCard({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
