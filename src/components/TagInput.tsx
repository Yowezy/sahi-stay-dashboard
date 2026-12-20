import { useState, type KeyboardEvent } from 'react';
import { RiCloseLine } from '@remixicon/react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { cn } from '@/lib/utils';

interface TagInputProps {
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Accessible name for the text input, e.g. «وسم جديد». */
  inputLabel: string;
  /** Accessible name prefix for each chip remove button. */
  removeLabel: string;
  maxItems: number;
  maxLength?: number;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
}

/**
 * Chip/tag input for short owner-entered lists. Enter or «إضافة» commits a
 * chip; duplicates are ignored.
 */
export function TagInput({
  id,
  value,
  onChange,
  disabled = false,
  placeholder,
  inputLabel,
  removeLabel,
  maxItems,
  maxLength,
  ariaInvalid,
  ariaDescribedBy,
}: TagInputProps) {
  const [draft, setDraft] = useState('');
  const atLimit = value.length >= maxItems;
  const inputDisabled = disabled || atLimit;

  function addTag(raw: string) {
    const tag = raw.trim();
    if (!tag || atLimit) return;
    if (value.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...value, tag]);
    setDraft('');
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      // Never submit the surrounding form from the tag input.
      event.preventDefault();
      addTag(draft);
    }
  }

  return (
    <div className="tag-input flex min-w-0 flex-col gap-2">
      {value.length > 0 ? (
        <ul className="tag-list flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <li key={tag} className="min-w-0">
              <Badge
                variant="secondary"
                className={cn(
                  'tag-chip h-auto max-w-full gap-1 px-2 py-1 text-[11px] font-medium whitespace-normal',
                  disabled && 'opacity-60',
                )}
              >
                <span className="min-w-0 break-words">{tag}</span>
                <button
                  type="button"
                  className="tag-remove shrink-0 rounded-full p-0.5 transition-colors hover:bg-foreground/10 disabled:cursor-not-allowed"
                  disabled={disabled}
                  aria-label={`${removeLabel} ${tag}`}
                  onClick={() => onChange(value.filter((item) => item !== tag))}
                >
                  <RiCloseLine className="size-3" aria-hidden="true" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="tag-add-row flex min-w-0 items-center gap-2">
        <Input
          id={id}
          type="text"
          className="min-w-0 flex-1"
          value={draft}
          disabled={inputDisabled}
          placeholder={atLimit ? `وصلت للحد الأقصى (${maxItems})` : placeholder}
          maxLength={maxLength}
          autoComplete="off"
          aria-label={inputLabel}
          aria-invalid={ariaInvalid ? true : undefined}
          aria-describedby={ariaDescribedBy}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={inputDisabled || draft.trim() === ''}
          onClick={() => addTag(draft)}
        >
          إضافة
        </Button>
      </div>
    </div>
  );
}
