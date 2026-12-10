import { Callout } from '@app-builder/components/Callout';
import { type Sar } from '@app-builder/models/sar';
import { isSarDraftReadOnly, sarValueStatus } from '@app-builder/models/sar-draft';
import { type SarSchemaField } from '@app-builder/models/sar-schema';
import { useMarkSarReviewedMutation } from '@app-builder/queries/sar/draft';
import { useUpdateSarInputTextMutation } from '@app-builder/queries/sar/update-input-text';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Tag, type TagProps, TextArea } from 'ui-design-system';

export function SarStructuredContext({ sar, field }: { sar: Sar; field: SarSchemaField }) {
  const { t } = useTranslation(['sar', 'common']);
  const save = useUpdateSarInputTextMutation(sar);
  const accept = useMarkSarReviewedMutation(sar);
  const value = sar.values[field.template];
  const saved = (sar.inputText.trim() ? sar.inputText : value?.value) || sar.narrativeDraft;
  const [edit, setEdit] = useState<string | null>(null);
  const text = edit ?? saved;
  const disabled = isSarDraftReadOnly(sar) || save.isPending || accept.isPending;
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
  const failed = () => toast.error(t('common:errors.unknown'));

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
              onClick={() =>
                save
                  .mutateAsync(edit)
                  .then((result) => {
                    if (result) setEdit(null);
                  })
                  .catch(failed)
              }
            >
              {t('common:save')}
            </Button>
          ) : status === 'case_agent' ? (
            <Button
              size="small"
              variant="primary"
              disabled={disabled}
              onClick={() => accept.mutateAsync([field.template]).catch(failed)}
            >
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
          onChange={(e) => setEdit(e.target.value)}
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
