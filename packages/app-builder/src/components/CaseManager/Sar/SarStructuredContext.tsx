import { Callout } from '@app-builder/components/Callout';
import { type Sar } from '@app-builder/models/sar';
import { isSarDraftReadOnly, sarValueStatus } from '@app-builder/models/sar-draft';
import { type SarSchemaField } from '@app-builder/models/sar-schema';
import { useMarkSarReviewedMutation } from '@app-builder/queries/sar/draft';
import { clearSarFailedWrite, SAR_INPUT_TEXT_WRITE_KEY } from '@app-builder/queries/sar/save-state';
import { useUpdateSarInputTextMutation } from '@app-builder/queries/sar/update-input-text';
import { useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Tag, type TagProps, TextArea } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { useSarEditGuard } from './useSarEditGuard';

export function SarStructuredContext({ sar, field }: { sar: Sar; field: SarSchemaField }) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const save = useUpdateSarInputTextMutation(sar);
  const accept = useMarkSarReviewedMutation(sar);
  const value = sar.values[field.template];
  const saved = (sar.inputText.trim() ? sar.inputText : value?.value) || sar.narrativeDraft;
  const [edit, setEdit] = useState<string | null>(null);
  const prevSarIdRef = useRef(sar.id);

  useEffect(() => {
    if (prevSarIdRef.current !== sar.id) {
      prevSarIdRef.current = sar.id;
      setEdit(null);
    }
  }, [sar.id]);

  const text = edit ?? saved;
  const readOnly = isSarDraftReadOnly(sar);
  const isDirty = !readOnly && edit !== null && edit !== saved;
  const disabled = readOnly || save.isPending || accept.isPending;
  const issues = sar.issues.filter((issue) => issue.path === field.template);
  const status = sar.inputText.trim() ? 'human' : sarValueStatus(value ?? null);
  const tag: { color: TagProps['color']; label: string } | null =
    status === 'human'
      ? { color: 'grey', label: t('sar:draft.status.human') }
      : status === 'accepted'
        ? { color: 'green', label: t('sar:draft.status.accepted') }
        : saved
          ? { color: 'purple', label: t('sar:draft.by_case_agent') }
          : null;

  const editRef = useRef(edit);
  editRef.current = edit;
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  const saveDraft = useCallback(async (): Promise<boolean> => {
    if (readOnlyRef.current) return true;
    const currentEdit = editRef.current;
    if (currentEdit === null || currentEdit === savedRef.current) return true;
    try {
      const updated = await save.mutateAsync(currentEdit);
      if (!updated) return false;
      setEdit((latest) => (latest === currentEdit ? null : latest));
      return true;
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
      return false;
    }
  }, [save, t]);

  useSarEditGuard(isDirty, {
    sarId: sar.id,
    flush: saveDraft,
    outsideFacts: true,
  });

  const handleAccept = async () => {
    try {
      await accept.mutateAsync([field.template]);
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  return (
    <section className="flex flex-col gap-md p-md">
      <Callout color="purple" icon="lightbulb">
        {t('sar:draft.context_help')}
      </Callout>
      <div className="flex flex-wrap items-center gap-sm">
        <label htmlFor="sar-summary" className="font-semibold">
          {t('sar:draft.analysis')}
        </label>
        {tag ? (
          <Tag color={tag.color} size="small">
            {tag.label}
          </Tag>
        ) : null}
        <div className="ms-auto flex gap-sm">
          {edit !== null && edit !== saved ? (
            <Button
              size="small"
              variant="primary"
              disabled={disabled}
              aria-busy={save.isPending || undefined}
              onClick={() => void saveDraft()}
            >
              {save.isPending ? <Icon icon="spinner" className="size-3.5 animate-spin" aria-hidden /> : null}
              {t('common:save')}
            </Button>
          ) : status === 'case_agent' ? (
            <Button size="small" variant="primary" disabled={disabled} onClick={() => void handleAccept()}>
              {t('sar:draft.value.accept')}
            </Button>
          ) : null}
        </div>
      </div>
      <div className="relative">
        <TextArea
          id="sar-summary"
          rows={14}
          className="pb-xl"
          value={text}
          disabled={disabled}
          maxLength={field.maxLength ?? undefined}
          onChange={(e) => {
            const next = e.target.value;
            setEdit(next);
            if (next === saved) {
              clearSarFailedWrite(queryClient, sar.id, SAR_INPUT_TEXT_WRITE_KEY);
            }
          }}
        />
        <span className="absolute end-md bottom-sm text-xs text-grey-secondary">
          {field.maxLength
            ? t('sar:draft.counter_max', { length: text.length, max: field.maxLength })
            : t('sar:draft.counter', { length: text.length })}
        </span>
      </div>
      {issues.map((issue) => (
        <Callout
          key={`${issue.path}/${issue.code}`}
          color={issue.severity === 'blocking' ? 'red' : 'orange'}
          icon="error"
        >
          {issue.message}
        </Callout>
      ))}
    </section>
  );
}
