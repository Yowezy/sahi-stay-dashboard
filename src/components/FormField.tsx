import type { ReactNode } from 'react';
import { Label } from './ui/label';
import { Alert, AlertTitle } from './ui/alert';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  required = false,
  error,
  hint,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('field flex min-w-0 flex-col gap-1.5', className)}>
      <Label htmlFor={id} className="field-label text-xs font-medium">
        {label}
        {required ? (
          <span className="req text-destructive" aria-hidden="true">
            *
          </span>
        ) : null}
      </Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="field-hint text-[11px] leading-5 text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="field-error text-[11px] font-medium leading-5 text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormErrorSummary({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;
  return (
    <Alert variant="destructive" className="form-errors col-span-full border-destructive/40 bg-destructive/5">
      <AlertTitle className="text-xs font-semibold">تحقق من الحقول التالية:</AlertTitle>
      <ul className="col-start-2 mt-1 list-disc space-y-0.5 ps-4 text-[11px] leading-5">
        {errors.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </Alert>
  );
}
