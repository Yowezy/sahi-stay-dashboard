import type { ReactNode } from 'react';
import { Card } from '../../components/ui/card';
import { cn } from '@/lib/utils';

interface AuthScreenProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}

/** Shared Sahi auth-screen shell: approved logo, Thmanyah title, and mobile auth scale. */
export function AuthScreen({ title, subtitle, children, className }: AuthScreenProps) {
  return (
    <div
      className="auth-screen flex min-h-dvh items-center justify-center bg-muted/40 px-4 py-10"
      dir="rtl"
    >
      <Card className={cn('auth-card w-full max-w-sm gap-5 p-5 sm:p-6', className)}>
        <header className="auth-head flex flex-col items-center gap-2 text-center">
          <img
            className="auth-logo h-auto w-[150px]"
            src="/sahi-logo.svg"
            alt="صاحي للشقق"
            width={217}
            height={77}
          />
          <h1 className="auth-title mt-1 font-heading text-xl font-bold">{title}</h1>
          {subtitle ? (
            <p className="auth-sub text-xs leading-5 text-muted-foreground">{subtitle}</p>
          ) : null}
        </header>
        {children}
      </Card>
    </div>
  );
}
