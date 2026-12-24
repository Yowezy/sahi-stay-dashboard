import * as React from "react"
import { cn } from "cn"
import { Label } from "./label"
import { Separator } from "./separator"

function FieldGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="field-group" className={cn("flex flex-col gap-4", className)} {...props} />
}
function Field({ className, invalid, disabled, ...props }: React.ComponentProps<"div"> & { invalid?: boolean; disabled?: boolean }) {
  return <div data-slot="field" data-invalid={invalid || undefined} data-disabled={disabled || undefined} className={cn("flex min-w-0 flex-col gap-1.5", className)} {...props} />
}
function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
  return <Label data-slot="field-label" className={cn("field-label text-xs font-medium", className)} {...props} />
}
function FieldDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="field-description" className={cn("text-xs leading-5 text-muted-foreground", className)} {...props} />
}
function FieldError({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="field-error" className={cn("text-xs font-medium leading-5 text-destructive", className)} {...props} />
}
function FieldSet({ className, ...props }: React.ComponentProps<"fieldset">) {
  return <fieldset data-slot="field-set" className={cn("min-w-0", className)} {...props} />
}
function FieldLegend({ className, ...props }: React.ComponentProps<"legend">) {
  return <legend data-slot="field-legend" className={cn("font-heading text-base font-bold", className)} {...props} />
}
function FieldSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
  return <Separator data-slot="field-separator" className={className} {...props} />
}
export { FieldGroup, Field, FieldLabel, FieldDescription, FieldError, FieldSet, FieldLegend, FieldSeparator }
