import { Callout } from '@app-builder/components/Callout';
import { Spinner } from '@app-builder/components/Spinner';
import { type DataModel } from '@app-builder/models/data-model';
import {
  generateDraftBlockers,
  isSarSelectionFrozen,
  SAR_INPUTS_TABS,
  type Sar,
  type SarInputsTab,
  type SarObjectRef,
  type SarReachedFrom,
  sarFormatFamily,
  sarObjectKey,
} from '@app-builder/models/sar';
import { sarInputTextField } from '@app-builder/models/sar-schema';
import { useSarCandidatesQuery } from '@app-builder/queries/sar/candidates';
import { useSarFormatParametersQuery } from '@app-builder/queries/sar/format-parameters';
import { useGenerateSarMutation } from '@app-builder/queries/sar/generate';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import { useUpdateSarInputTextMutation } from '@app-builder/queries/sar/update-input-text';
import { useUpdateSarSelectionMutation } from '@app-builder/queries/sar/update-selection';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Tabs, TextArea } from 'ui-design-system';
import { SarAlertsSection } from './SarAlertsSection';
import { SarGenerateBlockers } from './SarGenerateBlockers';
import { SarTableTab } from './SarTableTab';

/** Where the analyst is in the Inputs: the sub-tab, and for a table tab, the table and its active object. */
export type SarInputsPlace = { tab?: SarInputsTab; table?: string; object?: string };

const TABLE_TAB_PREFIX = 'table:';

type SarInputsStepProps = {
  sar: Sar;
  caseId: string;
  dataModel: DataModel;
  place: SarInputsPlace;
  onPlaceChange: (place: SarInputsPlace) => void;
  onGenerated: () => void;
  onOpenDraft: () => void;
  canEditFormatParameters: boolean;
};

export function SarInputsStep({
  sar,
  caseId,
  dataModel,
  place,
  onPlaceChange,
  onGenerated,
  onOpenDraft,
  canEditFormatParameters,
}: SarInputsStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const frozen = isSarSelectionFrozen(sar);
  const selectionQuery = useSarSelectionQuery(sar.id);
  const candidatesQuery = useSarCandidatesQuery(sar.id);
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

  const tab = place.tab ?? 'alerts';
  const activeTable =
    tab === 'table' ? (dataModel.find((table) => table.name === place.table) ?? dataModel[0]) : undefined;
  const tabValue = activeTable ? `${TABLE_TAB_PREFIX}${activeTable.name}` : tab === 'table' ? 'alerts' : tab;

  const changeTab = (value: string) => {
    if (value.startsWith(TABLE_TAB_PREFIX)) {
      onPlaceChange({ tab: 'table', table: value.slice(TABLE_TAB_PREFIX.length) });
      return;
    }
    const next = SAR_INPUTS_TABS.find((candidate) => candidate === value);
    if (next) onPlaceChange({ tab: next });
  };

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
    <div className="flex flex-col">
      <div className="flex flex-col gap-md p-md">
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
        <Tabs variant="pills" value={tabValue} onValueChange={changeTab}>
          <Tabs.Button value="alerts">{t('sar:inputs.alerts.title')}</Tabs.Button>
          {dataModel.map((table) => {
            const count = selection.filter((s) => s.table === table.name).length;
            return (
              <Tabs.Button key={table.name} value={`${TABLE_TAB_PREFIX}${table.name}`}>
                {table.name}
                {count > 0 ? <Tabs.Count>{count}</Tabs.Count> : null}
              </Tabs.Button>
            );
          })}
          <Tabs.Button value="input_text">{t('sar:inputs.input_text.title')}</Tabs.Button>
        </Tabs>
        {tabValue === 'alerts' ? (
          <SarAlertsSection
            caseId={caseId}
            selection={selection}
            disabled={selectionDisabled}
            onToggle={toggleSelected}
          />
        ) : null}
        {activeTable ? (
          candidatesQuery.isPending || selectionQuery.isPending ? (
            <Spinner className="size-5" />
          ) : (
            <SarTableTab
              key={activeTable.name}
              sarId={sar.id}
              dataModel={dataModel}
              table={activeTable}
              candidates={candidatesQuery.data ?? []}
              selection={selection}
              disabled={selectionDisabled}
              activeObjectId={place.object}
              onActiveObjectChange={(object) => onPlaceChange({ tab: 'table', table: activeTable.name, object })}
              onGoTo={(object) => onPlaceChange({ tab: 'table', table: object.table, object: object.objectId })}
              onToggle={toggleSelected}
            />
          )
        ) : null}
        {tabValue === 'input_text' ? (
          <section className="flex flex-col gap-md">
            <Callout color="purple" icon="lightbulb">
              {t('sar:inputs.input_text.description')}
            </Callout>
            <label htmlFor="sar-input-text" className="sr-only">
              {t('sar:inputs.input_text.title')}
            </label>
            <div className="relative">
              <TextArea
                id="sar-input-text"
                value={text}
                maxLength={maxLength}
                rows={14}
                className="pb-xl"
                placeholder={t('sar:inputs.input_text.placeholder')}
                onChange={(e) => setInputText(e.target.value)}
                onBlur={() => {
                  saveInputText().catch(() => toast.error(t('common:errors.unknown')));
                }}
              />
              <span className="pointer-events-none absolute end-md bottom-sm text-xs text-grey-secondary">
                {maxLength
                  ? t('sar:inputs.input_text.counter_max', { length: text.length, max: maxLength })
                  : t('sar:inputs.input_text.counter', { length: text.length })}
              </span>
            </div>
          </section>
        ) : null}
      </div>
      {frozen ? null : (
        <footer className="border-grey-border flex items-center gap-md border-t px-md py-sm">
          <div className="flex-1">
            <SarGenerateBlockers blockers={blockers} canEditFormatParameters={canEditFormatParameters} />
          </div>
          <Button
            variant="primary"
            disabled={blockers.length > 0 || generate.isPending || updateInputText.isPending}
            onClick={startGeneration}
          >
            {t('sar:inputs.generate')}
          </Button>
        </footer>
      )}
    </div>
  );
}
