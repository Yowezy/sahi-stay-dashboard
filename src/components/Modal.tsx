import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  role?: 'dialog' | 'alertdialog';
}

const SIZE_CLASS: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
};

/**
 * Shared shadcn Dialog wrapper. Content scrolls inside a viewport-bounded
 * panel so long forms stay usable on small screens, and the header/footer
 * remain reachable.
 */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  size = 'md',
}: ModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={cn(
          'flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden p-0',
          SIZE_CLASS[size],
        )}
      >
        <DialogHeader className="flex shrink-0 flex-row items-center justify-between gap-3 border-b px-4 py-3 text-start sm:px-5">
          <DialogTitle className="min-w-0 truncate font-heading text-sm font-semibold sm:text-base">
            {title}
          </DialogTitle>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            onClick={onClose}
            aria-label="إغلاق النافذة"
          >
            <Icon name="close" size={17} />
          </Button>
        </DialogHeader>
        <DialogDescription className="sr-only">{title}</DialogDescription>
        <div className="modal-body min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {children}
        </div>
        {footer ? (
          <footer className="modal-foot flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-muted/30 px-4 py-3 sm:px-5">
            {footer}
          </footer>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
