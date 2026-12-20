import { RiTimeLine } from '@remixicon/react';
import { Alert, AlertDescription } from './ui/alert';

/** Shown wherever the engine does not expose a write endpoint yet. */
export function ComingSoonNotice({
  text = 'التعديل من اللوحة يُفعّل قريباً',
}: {
  text?: string;
}) {
  return (
    <Alert className="coming-soon border-border bg-muted/40" role="note">
      <RiTimeLine className="size-4" />
      <AlertDescription className="text-muted-foreground">{text}</AlertDescription>
    </Alert>
  );
}
