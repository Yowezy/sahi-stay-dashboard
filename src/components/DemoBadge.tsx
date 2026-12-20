import { Badge } from './ui/badge';

export function DemoBadge({ label = 'بيانات تجريبية' }: { label?: string }) {
  return (
    <Badge
      variant="outline"
      className="demo-pill gap-1.5 border-dashed bg-background text-[10px] font-medium text-muted-foreground"
    >
      <span className="demo-dot size-1.5 shrink-0 bg-amber-500" aria-hidden="true" />
      {label}
    </Badge>
  );
}
