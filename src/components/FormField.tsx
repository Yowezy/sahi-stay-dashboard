import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Alert, AlertTitle } from './ui/alert';
import { Field, FieldDescription, FieldError, FieldLabel } from './ui/field';
interface FormFieldProps { id: string; label: string; required?: boolean; error?: string; hint?: string; className?: string; children: ReactNode; }
export function FormField({ id, label, required = false, error, hint, className, children }: FormFieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(children) && children.type !== 'div' ? cloneElement(children as ReactElement<Record<string, unknown>>, {
    id: (children.props as Record<string, unknown>).id ?? id,
    'aria-describedby': [(children.props as Record<string, unknown>)['aria-describedby'], describedBy].filter(Boolean).join(' ') || undefined,
    'aria-invalid': error ? true : (children.props as Record<string, unknown>)['aria-invalid'],
    'aria-required': required || undefined,
    required: required || (children.props as Record<string, unknown>).required,
  }) : children;
  return <Field invalid={Boolean(error)} className={className}><FieldLabel htmlFor={id}>{label}{required ? <span className="req text-destructive" aria-hidden="true">*</span> : null}</FieldLabel>{control}{hint ? <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription> : null}{error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}</Field>;
}
export function FormErrorSummary({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;
  return <Alert role="alert" variant="destructive" className="form-errors col-span-full border-destructive/40 bg-destructive/5"><AlertTitle className="text-xs font-semibold">تحقق من الحقول التالية:</AlertTitle><ul className="col-start-2 mt-1 list-disc space-y-0.5 ps-4 text-xs leading-5">{errors.map((message) => <li key={message}>{message}</li>)}</ul></Alert>;
}
