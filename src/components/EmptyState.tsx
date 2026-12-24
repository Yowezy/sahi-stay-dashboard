import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from './ui/empty';
import { Skeleton } from './ui/skeleton';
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
    <Empty className={`empty-state ${compact ? 'px-3 py-6' : 'px-4 py-10'}`}>
      <EmptyHeader>
        <EmptyMedia variant="icon" className="empty-icon size-10 bg-muted text-muted-foreground">
          <Icon name={icon} size={22} />
        </EmptyMedia>
        <EmptyTitle className="text-sm font-semibold">{title}</EmptyTitle>
        <EmptyDescription className="max-w-sm text-xs leading-6">{description}</EmptyDescription>
      </EmptyHeader>
      {action ? <EmptyContent className="empty-action mt-2">{action}</EmptyContent> : null}
    </Empty>
  );
}

export function LoadingState({ label = 'جاري التحميل…' }: { label?: string }) {
  return (
    <div className="flex min-h-28 flex-col justify-center gap-3 border bg-card p-6" role="status" aria-live="polite" aria-label={label}>
      <Skeleton className="h-4 w-2/5" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-3/5" />
      <span className="text-xs text-muted-foreground">{label}</span>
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
