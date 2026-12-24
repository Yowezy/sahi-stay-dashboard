import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/button';
import type { Booking } from '../../data/types';
import { cn } from '@/lib/utils';

interface ProofViewerProps {
  booking: Booking;
  /** Refetch booking detail to mint a fresh signed proof URL. */
  onRefresh: () => Promise<Booking | null>;
}

function looksLikeDocument(booking: Booking): boolean {
  if (booking.paymentProofKind === 'document') return true;
  if (booking.paymentProofKind === 'image') return false;
  if (booking.paymentProofMimeType === 'application/pdf') return true;
  return /\.pdf($|\?)/i.test(booking.paymentProofUrl ?? '');
}

export function ProofViewer({ booking, onRefresh }: ProofViewerProps) {
  const [url, setUrl] = useState<string | null>(booking.paymentProofUrl);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const autoRefreshedFor = useRef<string | null>(null);

  useEffect(() => {
    setUrl(booking.paymentProofUrl);
    setFailed(false);
    setZoomed(false);
  }, [booking.id, booking.paymentProofUrl]);

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const fresh = await onRefresh();
      if (fresh?.paymentProofUrl && fresh.paymentProofUrl !== url) {
        setUrl(fresh.paymentProofUrl);
        setFailed(false);
      } else if (fresh?.paymentProofUrl) {
        // Same URL re-minted: force reload by clearing then restoring.
        setUrl(null);
        requestAnimationFrame(() => {
          setUrl(fresh.paymentProofUrl);
          setFailed(false);
        });
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setRefreshing(false);
    }
  }

  function handleError() {
    if (url && autoRefreshedFor.current !== url) {
      autoRefreshedFor.current = url;
      void refresh();
      return;
    }
    setFailed(true);
  }

  if (!url && !failed) {
    return (
      <div className="proof-viewer-empty border border-dashed border-border bg-muted/40 p-4 text-center text-xs text-muted-foreground">
        ما فيه إثبات مرفق لهذا الحجز.
      </div>
    );
  }

  const document = looksLikeDocument(booking);

  return (
    <div className="proof-viewer flex flex-col gap-2">
      <div className="proof-viewer-frame relative overflow-auto border border-border bg-muted/30">
        {failed || !url ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-4 text-center">
            <Icon name="warning" size={24} />
            <p className="text-xs leading-5 text-muted-foreground">
              تعذّر عرض الإثبات. قد يكون رابط العرض انتهى.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => void refresh()} disabled={refreshing}>
              <Icon name="refresh" size={14} />
              {refreshing ? 'جاري التحديث…' : 'تحديث رابط الإثبات'}
            </Button>
          </div>
        ) : document ? (
          <iframe
            title={`إثبات دفع الحجز ${booking.reference}`}
            src={url}
            className="proof-viewer-document h-[55dvh] w-full bg-background"
            onError={handleError}
          />
        ) : (
          <img
            src={url}
            alt={`إثبات تحويل الحجز ${booking.reference}`}
            className={cn(
              'proof-viewer-image mx-auto block max-h-[55dvh] w-full object-contain',
              zoomed && 'max-h-none w-auto max-w-none',
            )}
            onError={handleError}
          />
        )}
      </div>
      {url && !failed ? (
        <div className="flex flex-wrap items-center gap-2">
          {!document ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setZoomed((v) => !v)}>
              {zoomed ? 'تصغير الإثبات' : 'تكبير الإثبات'}
            </Button>
          ) : null}
          <a
            href={url}
            target="_blank"
            rel="noreferrer noopener"
            className="action-link inline-flex min-h-11 items-center gap-1 border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
          >
            <Icon name="external" size={14} />
            فتح الأصل
          </a>
          <Button type="button" variant="ghost" size="sm" onClick={() => void refresh()} disabled={refreshing}>
            <Icon name="refresh" size={14} />
            {refreshing ? 'جاري التحديث…' : 'تحديث الرابط'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
