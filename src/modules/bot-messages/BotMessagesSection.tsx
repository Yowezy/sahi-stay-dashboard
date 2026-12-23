import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { useData } from '../../app/DataProvider';
import { useToast } from '../../app/ToastProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorState, LoadingState } from '../../components/EmptyState';
import { FormField } from '../../components/FormField';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Label } from '../../components/ui/label';
import { NativeSelect, NativeSelectOption } from '../../components/ui/native-select';
import { Textarea } from '../../components/ui/textarea';
import { toArabicErrorMessage } from '../../data/api/errors';
import { todayRiyadh } from '../../data/time';
import type { Apartment, Booking, BotMessage, StaySettings } from '../../data/types';
import {
  findVariableTokens,
  MAX_BOT_TEMPLATE_LENGTH,
  missingRequiredVariables,
  normalizeVariableName,
  renderBotMessagePreview,
  requiredVariableWarning,
  resolveTokenDeletion,
  snapCaretOutOfToken,
  variableToken,
  type BotPreviewContext,
} from '../../shared/botMessages';
import { formatTimeAr } from '../../shared/format';
import { cn } from '@/lib/utils';

function badgeLabel(message: BotMessage): string {
  return message.isModified ? 'معدَّل' : 'افتراضي';
}

interface PreviewData {
  settings: StaySettings | null;
  apartments: Apartment[];
  bookings: Booking[];
}

const EMPTY_PREVIEW_DATA: PreviewData = {
  settings: null,
  apartments: [],
  bookings: [],
};

function pickPreviewBooking(bookings: Booking[], today: string): Booking | null {
  const active = bookings.filter(
    (booking) => booking.status !== 'cancelled' && booking.status !== 'expired',
  );
  return (
    active.find((booking) => booking.checkIn <= today && today < booking.checkOut) ??
    active.find((booking) => booking.checkIn >= today) ??
    active[0] ??
    null
  );
}

export function BotMessagesSection() {
  const { repositories, version } = useData();
  const { toast } = useToast();
  const canEdit = repositories.capabilities.editSettings;
  const [messages, setMessages] = useState<BotMessage[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [draftState, setDraftState] = useState<{
    key: string;
    template: string;
    source: string;
  } | null>(null);
  const [saveError, setSaveError] = useState('');
  const [deleteWarning, setDeleteWarning] = useState('');
  const [previewData, setPreviewData] = useState<PreviewData>(EMPTY_PREVIEW_DATA);
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const pendingCursorRef = useRef<number | null>(null);
  const savingRef = useRef(false);
  const resettingRef = useRef(false);
  const loadSeqRef = useRef(0);

  const loadMessages = useCallback(async () => {
    const seq = loadSeqRef.current + 1;
    loadSeqRef.current = seq;
    setLoading(true);
    setLoadError(null);
    try {
      const list = await repositories.botMessages.list();
      if (loadSeqRef.current === seq) {
        setMessages(list);
        setDraftState(null);
        setLoadError(null);
      }
      return list;
    } catch (caught) {
      if (loadSeqRef.current === seq) {
        setLoadError(toArabicErrorMessage(caught));
      }
      throw caught;
    } finally {
      if (loadSeqRef.current === seq) setLoading(false);
    }
  }, [repositories]);

  useEffect(() => {
    loadMessages().catch(() => undefined);
    return () => {
      loadSeqRef.current += 1;
    };
  }, [loadMessages]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      repositories.settings.get(),
      repositories.apartments.list(),
      repositories.bookings.list(),
    ]).then(([settingsResult, apartmentsResult, bookingsResult]) => {
      if (!active) return;
      setPreviewData({
        settings: settingsResult.status === 'fulfilled' ? settingsResult.value : null,
        apartments: apartmentsResult.status === 'fulfilled' ? apartmentsResult.value : [],
        bookings: bookingsResult.status === 'fulfilled' ? bookingsResult.value : [],
      });
    });
    return () => {
      active = false;
    };
  }, [repositories, version]);

  const list = useMemo(() => messages ?? [], [messages]);
  const selected = useMemo(
    () => list.find((message) => message.key === selectedKey) ?? null,
    [list, selectedKey],
  );

  // Keep an editable reply selected so the desktop editor pane and the mobile
  // selector always show a concrete message beside the list.
  useEffect(() => {
    if (!messages || !canEdit) return;
    if (selectedKey && messages.some((message) => message.key === selectedKey)) return;
    setSelectedKey(messages[0]?.key ?? null);
  }, [messages, canEdit, selectedKey]);

  // Derive the visible draft synchronously from the selected reply so the
  // editor never renders an empty template for a frame after switching replies
  // or receiving fresh data.
  const draftTemplate =
    selected &&
    draftState &&
    draftState.key === selected.key &&
    draftState.source === selected.template
      ? draftState.template
      : (selected?.template ?? '');

  function updateDraftTemplate(next: string) {
    if (!selected) return;
    setDraftState({ key: selected.key, template: next, source: selected.template });
  }

  useLayoutEffect(() => {
    const cursor = pendingCursorRef.current;
    if (cursor === null) return;
    pendingCursorRef.current = null;
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    textarea.setSelectionRange(cursor, cursor);
  }, [draftTemplate]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    const mirror = mirrorRef.current;
    if (textarea && mirror) mirror.scrollTop = textarea.scrollTop;
  }, [draftTemplate]);

  const variables = useMemo(() => {
    if (!selected) return [];
    const names: string[] = [];
    const seen = new Set<string>();
    for (const raw of [...selected.variables, ...selected.requiredVariables]) {
      const name = normalizeVariableName(raw);
      if (name && !seen.has(name)) {
        seen.add(name);
        names.push(name);
      }
    }
    return names;
  }, [selected]);

  const requiredNames = useMemo(
    () => new Set((selected?.requiredVariables ?? []).map(normalizeVariableName)),
    [selected],
  );

  const missingVariables = useMemo(
    () =>
      selected ? missingRequiredVariables(draftTemplate, selected.requiredVariables) : [],
    [draftTemplate, selected],
  );

  const previewContext = useMemo<BotPreviewContext>(() => {
    const settings = previewData.settings;
    const booking = pickPreviewBooking(previewData.bookings, todayRiyadh());
    const apartment = booking
      ? previewData.apartments.find((item) => item.id === booking.apartmentId) ?? null
      : previewData.apartments[0] ?? null;
    const apartmentLocation = apartment
      ? [apartment.district, apartment.city].filter(Boolean).join('، ')
      : '';
    return {
      stayName: settings?.stayName,
      apartmentName: apartment?.name ?? booking?.apartmentName ?? '',
      guestName: booking?.guestName,
      reference: booking?.reference,
      checkIn: booking?.checkIn,
      checkOut: booking?.checkOut,
      nights: booking?.nights,
      totalSar: booking?.totalSar,
      location: apartment ? apartmentLocation : '',
      city: apartment?.city || settings?.city,
      mapsUrl: apartment?.locationUrl ?? '',
      checkInTime: settings?.checkInTime,
      checkOutTime: settings?.checkOutTime,
      phone: booking?.guestPhone || settings?.supportPhone || settings?.ownerAlertNumber,
      holdExpiresAt: booking?.holdExpiresAt,
      bankName: settings?.bankName,
      accountName: settings?.accountName,
      iban: settings?.iban,
      paymentInstructions: settings?.paymentInstructions,
    };
  }, [previewData]);

  function openMessage(message: BotMessage) {
    if (!canEdit || savingRef.current) return;
    setSelectedKey(message.key);
    setDraftState({ key: message.key, template: message.template, source: message.template });
    setSaveError('');
    setDeleteWarning('');
    setResetError('');
  }

  function insertVariable(name: string) {
    if (!canEdit || !selected || saving) return;
    const token = variableToken(name);
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? draftTemplate.length;
    const end = textarea?.selectionEnd ?? start;
    const next = draftTemplate.slice(0, start) + token + draftTemplate.slice(end);
    pendingCursorRef.current = start + token.length;
    updateDraftTemplate(next);
    setSaveError('');
    setDeleteWarning('');
  }

  function handleTemplateKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (!selected || saving) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      const textarea = event.currentTarget;
      if (textarea.selectionStart !== textarea.selectionEnd) return;
      const caret = textarea.selectionStart;
      const tokens = findVariableTokens(draftTemplate);
      const boundary = tokens.find((token) =>
        event.key === 'ArrowLeft' ? caret === token.end : caret === token.start,
      );
      if (boundary) {
        event.preventDefault();
        const next = event.key === 'ArrowLeft' ? boundary.start : boundary.end;
        textarea.setSelectionRange(next, next);
        return;
      }
      const snapped = snapCaretOutOfToken(
        draftTemplate,
        caret,
        event.key === 'ArrowLeft' ? 'left' : 'right',
      );
      if (snapped.caret !== caret) {
        event.preventDefault();
        textarea.setSelectionRange(snapped.caret, snapped.caret);
      }
      return;
    }
    if (event.key !== 'Backspace' && event.key !== 'Delete') return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const textarea = event.currentTarget;
    const resolved = resolveTokenDeletion(
      draftTemplate,
      textarea.selectionStart,
      textarea.selectionEnd,
      event.key,
      selected.requiredVariables,
    );
    if (!resolved) return;
    event.preventDefault();
    if (resolved.blockedName) {
      setDeleteWarning(requiredVariableWarning(resolved.blockedName));
      return;
    }
    setDeleteWarning('');
    pendingCursorRef.current = resolved.start;
    updateDraftTemplate(draftTemplate.slice(0, resolved.start) + draftTemplate.slice(resolved.end));
    setSaveError('');
  }

  function snapSelectionOutsideTokens() {
    const textarea = textareaRef.current;
    if (!textarea || textarea.selectionStart !== textarea.selectionEnd) return;
    const caret = textarea.selectionStart;
    const snapped = snapCaretOutOfToken(draftTemplate, caret);
    if (snapped.caret !== caret) textarea.setSelectionRange(snapped.caret, snapped.caret);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !canEdit || savingRef.current) return;
    setSaveError('');
    if (missingVariables.length > 0) {
      setSaveError(requiredVariableWarning(missingVariables[0]));
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      await repositories.botMessages.update(selected.key, draftTemplate);
      await loadMessages();
      toast('تم حفظ رسالة البوت. التعديلات مباشرة الآن للبوت.');
    } catch (caught) {
      setSaveError(toArabicErrorMessage(caught));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function askReset() {
    if (!selected || !canEdit || saving || resettingRef.current) return;
    setResetError('');
    setResetOpen(true);
  }

  async function confirmReset() {
    if (!selected || !canEdit || resettingRef.current) return;
    const key = selected.key;
    resettingRef.current = true;
    setResetting(true);
    setResetError('');
    try {
      await repositories.botMessages.reset(key);
      await loadMessages();
      setResetOpen(false);
      toast('تمت استعادة الرسالة الافتراضية. التعديلات مباشرة الآن للبوت.');
    } catch (caught) {
      setResetError(toArabicErrorMessage(caught));
    } finally {
      resettingRef.current = false;
      setResetting(false);
    }
  }

  const previewText = renderBotMessagePreview(draftTemplate, previewContext);

  const mirrorContent = useMemo<ReactNode>(() => {
    const tokens = findVariableTokens(draftTemplate);
    if (tokens.length === 0) return draftTemplate;
    const nodes: ReactNode[] = [];
    let cursor = 0;
    tokens.forEach((token, index) => {
      if (token.start > cursor) {
        nodes.push(<span key={`text-${index}`}>{draftTemplate.slice(cursor, token.start)}</span>);
      }
      nodes.push(
        <span
          key={`token-${index}`}
          className={cn('bot-token', requiredNames.has(token.name) && 'is-required')}
          data-variable={token.name}
        >
          {token.raw}
        </span>,
      );
      cursor = token.end;
    });
    if (cursor < draftTemplate.length) {
      nodes.push(<span key="text-tail">{draftTemplate.slice(cursor)}</span>);
    }
    return nodes;
  }, [draftTemplate, requiredNames]);

  return (
    <section
      className="bot-messages-section"
      aria-labelledby="bot-messages-title"
    >
      <Card className="min-w-0 gap-4 py-4">
        <header className="flex flex-col gap-1 px-4">
          <h2 id="bot-messages-title" className="font-heading text-base font-bold">
            رسائل البوت
          </h2>
          <p className="text-[11px] leading-5 text-muted-foreground">
            عدّل نصوص الردود الأساسية للبوت. المتغيرات مثل {'{{اسم_المنشأة}}'} محمية
            ويستبدلها المحرك تلقائياً، وما فيه تنسيق أو روابط حرة.
          </p>
        </header>

        <div className="flex min-w-0 flex-col gap-4 px-4">
          {!canEdit ? (
            <p
              className="border border-border bg-muted/50 px-3 py-2 text-[11px] leading-5 text-muted-foreground"
              role="note"
            >
              عرض فقط. تعديل رسائل البوت متاح لصاحب حساب المنشأة.
            </p>
          ) : null}

          {loading && !messages ? (
            <LoadingState />
          ) : loadError || !messages ? (
            <ErrorState
              onRetry={() => loadMessages().catch(() => undefined)}
              message={loadError ?? undefined}
            />
          ) : (
            <>
              {canEdit ? (
                <div className="bot-mobile-picker flex min-w-0 flex-col gap-1.5 lg:hidden">
                  <Label
                    htmlFor="bot-message-mobile-select"
                    className="text-[11px] font-medium"
                  >
                    اختر الرسالة
                  </Label>
                  <NativeSelect
                    id="bot-message-mobile-select"
                    className="w-full"
                    value={selectedKey ?? ''}
                    disabled={saving}
                    onChange={(event) => {
                      const next = list.find((message) => message.key === event.target.value);
                      if (next) openMessage(next);
                    }}
                  >
                    {list.map((message) => (
                      <NativeSelectOption key={message.key} value={message.key}>
                        {message.label} — {badgeLabel(message)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              ) : null}

              <div
                className={cn(
                  'bot-messages-layout grid min-w-0 grid-cols-1 gap-4',
                  canEdit && 'lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]',
                )}
              >
                <div
                  className={cn(
                    'bot-list-pane min-w-0 lg:self-start',
                    canEdit && 'hidden lg:block',
                  )}
                >
                  <ul
                    className="bot-message-list flex max-h-[34rem] flex-col divide-y overflow-y-auto border"
                    aria-label="قائمة رسائل البوت"
                  >
                    {list.map((message) => {
                      const isSelected = selected?.key === message.key;
                      const badge = badgeLabel(message);
                      return (
                        <li key={message.key} className="bot-message-item min-w-0">
                          {canEdit ? (
                            <button
                              type="button"
                              className={cn(
                                'bot-message-row flex w-full items-center justify-between gap-2 px-3 py-2.5 text-start text-xs transition-colors',
                                isSelected
                                  ? 'is-selected bg-primary text-primary-foreground hover:bg-primary/95'
                                  : 'hover:bg-muted/60',
                              )}
                              onClick={() => openMessage(message)}
                              aria-pressed={isSelected}
                              data-selected={isSelected ? 'true' : undefined}
                            >
                              <span className="bot-message-label min-w-0 break-words font-medium">
                                {message.label}
                              </span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  'bot-badge shrink-0 text-[10px]',
                                  message.isModified
                                    ? 'is-modified border-transparent bg-[var(--brand-lime)] text-primary'
                                    : 'is-default',
                                  isSelected &&
                                    !message.isModified &&
                                    'border-primary-foreground/25 text-primary-foreground',
                                )}
                              >
                                {badge}
                              </Badge>
                            </button>
                          ) : (
                            <div className="bot-message-row is-static flex min-w-0 flex-col gap-1 px-3 py-2.5">
                              <div className="flex items-center justify-between gap-3">
                                <span className="bot-message-label break-words text-xs font-medium">
                                  {message.label}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'bot-badge shrink-0 text-[10px]',
                                    message.isModified
                                      ? 'is-modified border-transparent bg-[var(--brand-lime)] text-primary'
                                      : 'is-default',
                                  )}
                                >
                                  {badge}
                                </Badge>
                              </div>
                              <p className="bot-message-readonly-text break-words whitespace-pre-wrap text-[11px] leading-5 text-muted-foreground">
                                {message.template}
                              </p>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {canEdit ? (
                  <div className="bot-editor-pane min-w-0 lg:self-start">
                    {selected ? (
                      <form
                        className="bot-editor flex min-w-0 flex-col gap-3 border p-3 sm:p-4"
                        onSubmit={handleSave}
                        noValidate
                        data-selected-key={selected.key}
                      >
                        <header className="bot-editor-head flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="bot-editor-title font-heading text-sm font-semibold">
                              {selected.label}
                            </h3>
                          </div>
                          <Badge
                            variant="outline"
                            className={cn(
                              'bot-badge h-auto text-[10px]',
                              selected.isModified
                                ? 'is-modified border-transparent bg-[var(--brand-lime)] text-primary'
                                : 'is-default',
                            )}
                          >
                            {badgeLabel(selected)}
                          </Badge>
                        </header>

                        <FormField
                          id="bot-template"
                          label="نص الرسالة"
                          hint="استخدم أزرار المتغيرات لإدراجها في مكان المؤشر. لا تضيف روابط حرة."
                          error={saveError || undefined}
                        >
                          <div className="bot-template-editor">
                            <div
                              ref={mirrorRef}
                              aria-hidden="true"
                              data-slot="bot-template-mirror"
                              className="bot-template-mirror pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words"
                            >
                              {mirrorContent}
                            </div>
                            <Textarea
                              ref={textareaRef}
                              id="bot-template"
                              className="bot-template-input relative min-h-28"
                              rows={5}
                              value={draftTemplate}
                              disabled={saving}
                              onChange={(event) => {
                                updateDraftTemplate(event.target.value);
                                setSaveError('');
                                setDeleteWarning('');
                              }}
                              onKeyDown={handleTemplateKeyDown}
                              onSelect={snapSelectionOutsideTokens}
                              onClick={snapSelectionOutsideTokens}
                              onScroll={(event) => {
                                if (mirrorRef.current) {
                                  mirrorRef.current.scrollTop = event.currentTarget.scrollTop;
                                }
                              }}
                              aria-invalid={saveError ? true : undefined}
                              aria-describedby={
                                (saveError ? 'bot-template-error ' : '') +
                                (deleteWarning ? 'bot-delete-warning ' : '') +
                                'bot-template-hint'
                              }
                            />
                          </div>
                        </FormField>
                        <p
                          className="-mt-1 text-[10px] text-muted-foreground"
                          aria-live="polite"
                        >
                          {draftTemplate.length} / {MAX_BOT_TEMPLATE_LENGTH} حرف
                        </p>

                        {variables.length > 0 ? (
                          <div className="bot-variables flex min-w-0 flex-col gap-1.5">
                            <span className="section-label text-[11px] font-semibold text-muted-foreground">
                              المتغيرات المتاحة لهذه الرسالة
                            </span>
                            <div className="bot-variable-list flex flex-wrap gap-1.5">
                              {variables.map((name) => {
                                const required = requiredNames.has(name);
                                return (
                                  <Button
                                    key={name}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className={cn(
                                      'bot-variable-chip h-auto max-w-full gap-1.5 px-2 py-1 text-[10px]',
                                      required &&
                                        'is-required border-primary/30 bg-[var(--brand-lime)]/20',
                                    )}
                                    onClick={() => insertVariable(name)}
                                    disabled={saving}
                                    aria-label={`إدراج ${variableToken(name)}${required ? ' إلزامي' : ''}`}
                                  >
                                    <code className="font-sans" dir="ltr">
                                      {variableToken(name)}
                                    </code>
                                    {required ? (
                                      <span className="bot-var-required text-[#4f6a00]">
                                        إلزامي
                                      </span>
                                    ) : null}
                                  </Button>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}

                        {deleteWarning ? (
                          <p
                            id="bot-delete-warning"
                            className="bot-delete-warning border border-destructive/30 bg-destructive/5 px-3 py-2 text-[11px] font-medium text-destructive"
                            role="alert"
                          >
                            {deleteWarning}
                          </p>
                        ) : null}

                        {missingVariables.length > 0 ? (
                          <div
                            className="bot-required-warning flex flex-col gap-0.5 border border-destructive/30 bg-destructive/5 px-3 py-2 text-[11px] font-medium text-destructive"
                            role="alert"
                          >
                            {missingVariables.map((name) => (
                              <p key={name}>{requiredVariableWarning(name)}</p>
                            ))}
                          </div>
                        ) : null}

                        <div
                          className="bot-preview flex min-w-0 flex-col gap-1.5"
                          role="group"
                          aria-label="معاينة رسالة واتساب"
                        >
                          <span className="section-label text-[11px] font-semibold text-muted-foreground">
                            معاينة واتساب
                          </span>
                          <div className="bot-preview-bubble ms-auto max-w-[85%] bg-[#e7f6d5] px-3 py-2 text-[11px] leading-5 text-stone-900">
                            <p className="bot-preview-text break-words whitespace-pre-wrap">
                              {previewText}
                            </p>
                            <span className="bot-preview-time mt-1 block text-end text-[9px] text-stone-500">
                              {formatTimeAr('10:00')}
                            </span>
                          </div>
                        </div>

                        <div className="bot-editor-actions flex flex-wrap items-center gap-2 border-t pt-3">
                          <Button type="submit" size="sm" disabled={saving}>
                            {saving ? 'جاري الحفظ…' : 'حفظ'}
                          </Button>
                          {selected.isModified ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={askReset}
                              disabled={saving || resetting}
                            >
                              استعادة الافتراضي
                            </Button>
                          ) : null}
                        </div>
                      </form>
                    ) : (
                      <p className="border border-border bg-muted/30 px-3 py-4 text-center text-[11px] text-muted-foreground">
                        اختر رسالة من القائمة لتعديل نصها.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={resetOpen}
        title="استعادة الرسالة الافتراضية؟"
        message={
          selected ? (
            <>
              <p>
                راح ترجع رسالة <strong>{selected.label}</strong> إلى النص الافتراضي.
              </p>
              <p className="confirm-note">أي تعديل محفوظ على هذه الرسالة راح ينحذف.</p>
            </>
          ) : null
        }
        confirmLabel="استعادة الافتراضي"
        cancelLabel="إلغاء"
        busy={resetting}
        error={resetError}
        onConfirm={confirmReset}
        onClose={() => {
          if (!resetting) setResetOpen(false);
        }}
      />
    </section>
  );
}
