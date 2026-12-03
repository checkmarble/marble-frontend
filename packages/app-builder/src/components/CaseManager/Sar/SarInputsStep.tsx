import { Callout } from '@app-builder/components/Callout';
import {
  generateDraftBlockers,
  isSarSelectionFrozen,
  type Sar,
  type SarObjectRef,
  type SarReachedFrom,
  sarFormatFamily,
  sarObjectKey,
} from '@app-builder/models/sar';
import { sarInputTextField } from '@app-builder/models/sar-schema';
import { useSarFormatParametersQuery } from '@app-builder/queries/sar/format-parameters';
import { useGenerateSarMutation } from '@app-builder/queries/sar/generate';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import { useUpdateSarInputTextMutation } from '@app-builder/queries/sar/update-input-text';
import { useUpdateSarSelectionMutation } from '@app-builder/queries/sar/update-selection';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, TextArea } from 'ui-design-system';
import { SarAlertsSection } from './SarAlertsSection';
import { SarGenerateBlockers } from './SarGenerateBlockers';
import { SarRelatedObjectsSection } from './SarRelatedObjectsSection';

type SarInputsStepProps = {
  sar: Sar;
  caseId: string;
  table: string | undefined;
  onTableChange: (table: string) => void;
  onGenerated: () => void;
  onOpenDraft: () => void;
  canEditFormatParameters: boolean;
};

export function SarInputsStep({
  sar,
  caseId,
  table,
  onTableChange,
  onGenerated,
  onOpenDraft,
  canEditFormatParameters,
}: SarInputsStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const frozen = isSarSelectionFrozen(sar);
  const selectionQuery = useSarSelectionQuery(sar.id);
  const settingsQuery = useSarFormatParametersQuery(sarFormatFamily(sar.formatKey));
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  const updateInputText = useUpdateSarInputTextMutation(sar);
  const updateSelection = useUpdateSarSelectionMutation(sar);
  const generate = useGenerateSarMutation(sar);
  const [inputText, setInputText] = useState<string | null>(null);
  const text = inputText ?? sar.inputText;
  const maxLength = schemaQuery.data ? (sarInputTextField(schemaQuery.data)?.maxLength ?? undefined) : undefined;
  const selection = selectionQuery.data ?? [];
  const selectedKeys = new Set(selection.map(sarObjectKey));
  const selectionDisabled = frozen || updateSelection.isPending;

  const toggleSelected = (object: SarObjectRef, reachedFrom?: SarReachedFrom) => {
    const ref = { table: object.table, objectId: object.objectId };
    const change = selectedKeys.has(sarObjectKey(ref))
      ? { add: [], remove: [ref] }
      : { add: [{ ...ref, reachedFrom }], remove: [] };
    updateSelection.mutateAsync(change).catch(() => toast.error(t('common:errors.unknown')));
  };

  const saveInputText = async (): Promise<boolean> => {
    if (inputText === null || inputText === sar.inputText) return true;
    const saved = await updateInputText.mutateAsync(inputText);
    if (saved) setInputText(null);
    return saved !== null;
  };

  const blockers = generateDraftBlockers({
    inputText: text,
    selectionCount: selection.length,
    formatParameters: settingsQuery.data ?? null,
  });

  const startGeneration = async () => {
    try {
      if (!(await saveInputText())) return;
      if (await generate.mutateAsync()) onGenerated();
    } catch {
      toast.error(t('common:errors.unknown'));
    }
  };

  return (
    <div className="flex flex-col gap-lg">
      {frozen ? (
        <Callout color="purple" icon="lock" bordered>
          <div className="flex flex-1 items-center justify-between gap-md">
            <span>{t('sar:inputs.frozen')}</span>
            <Button variant="secondary" onClick={onOpenDraft}>
              {t('sar:inputs.open_draft')}
            </Button>
          </div>
        </Callout>
      ) : null}
      <SarAlertsSection caseId={caseId} selection={selection} disabled={selectionDisabled} onToggle={toggleSelected} />
      <SarRelatedObjectsSection
        sar={sar}
        selection={selection}
        disabled={selectionDisabled}
        table={table}
        onTableChange={onTableChange}
        onToggle={toggleSelected}
      />
      <section className="flex flex-col gap-sm">
        <label htmlFor="sar-input-text" className="text-m font-semibold">
          {t('sar:inputs.input_text.title')}
        </label>
        <p className="text-s text-grey-secondary">{t('sar:inputs.input_text.description')}</p>
        <TextArea
          id="sar-input-text"
          value={text}
          maxLength={maxLength}
          rows={8}
          placeholder={t('sar:inputs.input_text.placeholder')}
          onChange={(e) => setInputText(e.target.value)}
          onBlur={() => {
            saveInputText().catch(() => toast.error(t('common:errors.unknown')));
          }}
        />
        <span className="text-xs text-grey-secondary self-end">
          {maxLength
            ? t('sar:inputs.input_text.counter_max', { length: text.length, max: maxLength })
            : t('sar:inputs.input_text.counter', { length: text.length })}
        </span>
      </section>
      {frozen ? null : (
        <div className="flex flex-col items-end gap-sm">
          <Button
            variant="primary"
            disabled={blockers.length > 0 || generate.isPending || updateInputText.isPending}
            onClick={startGeneration}
          >
            {t('sar:inputs.generate')}
          </Button>
          <SarGenerateBlockers blockers={blockers} canEditFormatParameters={canEditFormatParameters} />
        </div>
      )}
    </div>
  );
}
