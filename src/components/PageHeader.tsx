import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="page-header flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-2xl space-y-2">
        <p className="page-eyebrow flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <span className="size-2 shrink-0 bg-[var(--brand-lime)] ring-1 ring-foreground/15" aria-hidden="true" />
          {eyebrow}
        </p>
        <h1 className="font-heading text-3xl font-bold leading-[1.4] sm:text-4xl">
          {title}
        </h1>
        <p className="hidden max-w-2xl text-sm leading-[1.7] text-muted-foreground lg:block">{description}</p>
      </div>
      {actions ? (
        <div className="page-header-actions flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div>
      ) : null}
    </header>
  );
}
