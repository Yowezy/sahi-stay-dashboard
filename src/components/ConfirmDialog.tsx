import type { ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Confirmation prompt built on the shadcn AlertDialog primitive for
 * irreversible or guest-facing decisions.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  tone = 'default',
  busy = false,
  error,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !busy) onClose();
      }}
    >
      <AlertDialogContent className="max-h-[calc(100dvh-1.5rem)] gap-4 overflow-y-auto p-4 sm:p-5">
        <AlertDialogHeader className="gap-2 text-start">
          <AlertDialogTitle className="font-heading text-base font-semibold">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-xs leading-6 text-muted-foreground">
              {message}
              {error ? (
                <p
                  className="confirm-error border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-xs font-medium text-destructive"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:justify-start">
          <AlertDialogAction
            variant={tone === 'danger' ? 'destructive' : 'default'}
            onClick={(event) => { event.preventDefault(); onConfirm(); }}
            disabled={busy}
          >
            {confirmLabel}
          </AlertDialogAction>
          <AlertDialogCancel onClick={onClose} disabled={busy}>
            {cancelLabel}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
