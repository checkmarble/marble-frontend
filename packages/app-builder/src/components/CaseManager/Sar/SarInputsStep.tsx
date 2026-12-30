import { Callout } from '@app-builder/components/Callout';
import { ShortcutButton } from '@app-builder/components/Shortcuts/ShortcutButton';
import { useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { Spinner } from '@app-builder/components/Spinner';
import { type DataModel, type TableModel } from '@app-builder/models/data-model';
import {
  isSarLocked,
  type Sar,
  type SarCandidate,
  type SarObjectRef,
  type SarSelectedObject,
  sarObjectKey,
} from '@app-builder/models/sar';
import { useSarCandidatesQuery } from '@app-builder/queries/sar/candidates';
import { useUpdateSarSuggestionsMutation } from '@app-builder/queries/sar/case-agent';
import { useSarAction } from '@app-builder/queries/sar/sar-write';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, cn, Tabs, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarGenerateBlockers } from './SarGenerateBlockers';
import { SarInputsAnalysis } from './SarInputsAnalysis';
import { SarTableTab } from './SarTableTab';
import { useSarInputs } from './useSarInputs';
import { useSarObjectLabels } from './useSarObjectLabels';

/** Where the analyst is in the Inputs: the table tab, and its active object. */
export type SarInputsPlace = { table?: string; object?: string };

type SarInputsStepProps = {
  sar: Sar;
  dataModel: DataModel;
  place: SarInputsPlace;
  onPlaceChange: (place: SarInputsPlace) => void;
  onOpenDraft: () => void;
  canEditFormatParameters: boolean;
};

type TableCounts = { selected: number; declared: number; autoAdded: number; candidates: number };

function countTables(
  dataModel: DataModel,
  selection: readonly SarSelectedObject[],
  candidates: readonly SarCandidate[],
): Map<string, TableCounts> {
  const counts = new Map<string, TableCounts>(
    dataModel.map((table) => [table.name, { selected: 0, declared: 0, autoAdded: 0, candidates: 0 }]),
  );
  for (const item of selection) {
    const entry = counts.get(item.table);
    if (!entry) continue;
    entry.selected++;
    if (item.autoAdded) entry.autoAdded++;
    else entry.declared++;
  }
  for (const candidate of candidates) {
    const entry = counts.get(candidate.table);
    if (entry) entry.candidates++;
  }
  return counts;
}

function hasObjects(counts: TableCounts | undefined): boolean {
  return !!counts && (counts.selected > 0 || counts.candidates > 0);
}

function tableTier(counts: TableCounts | undefined): number {
  if (!counts) return 2;
  if (counts.selected > 0) return 0;
  if (counts.candidates > 0) return 1;
  return 2;
}

function orderTablesByRelevance(dataModel: DataModel, counts: ReadonlyMap<string, TableCounts>): TableModel[] {
  return [...dataModel].sort((a, b) => tableTier(counts.get(a.name)) - tableTier(counts.get(b.name)));
}

function rankOf(order: string[], name: string): number {
  const index = order.indexOf(name);
  return index === -1 ? order.length : index;
}

export function SarInputsStep({
  sar,
  dataModel,
  place,
  onPlaceChange,
  onOpenDraft,
  canEditFormatParameters,
}: SarInputsStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const runAction = useSarAction();
  const freezeNoticeId = useId();
  const { prefill } = useSarCapabilities();
  const candidatesQuery = useSarCandidatesQuery(sar.id);
  const updateSuggestions = useUpdateSarSuggestionsMutation(sar);
  const {
    canGenerate,
    startGeneration,
    blockers,
    selection,
    generating,
    frozen,
    lockState,
    selectionPending,
    selectionLoading,
    selectionError,
    contextTruncated,
    declaredCount,
    autoAddedCount,
    tableCount,
    toggleSelected,
  } = useSarInputs();

  const candidates = candidatesQuery.data ?? [];
  const tableCounts = countTables(dataModel, selection, candidates);
  const linkedTables = new Set(candidates.flatMap((c) => c.links.map((link) => link.targetTable)));
  const listed = (table: TableModel) =>
    hasObjects(tableCounts.get(table.name)) ||
    linkedTables.has(table.name) ||
    // An object opened through a link may be the only one of its table.
    (table.name === place.table && (place.object !== undefined || selectionPending || candidatesQuery.isFetching));
  // Ranked once: re-ranking on each toggle would switch the active table mid-selection.
  const [tableOrder, setTableOrder] = useState<string[] | null>(null);
  const ready = candidatesQuery.isSuccess && !selectionLoading && !selectionError;
  if (tableOrder === null && ready) {
    setTableOrder(orderTablesByRelevance(dataModel, tableCounts).map((table) => table.name));
  }
  const orderedTables = (
    tableOrder
      ? [...dataModel].sort((a, b) => rankOf(tableOrder, a.name) - rankOf(tableOrder, b.name))
      : orderTablesByRelevance(dataModel, tableCounts)
  ).filter(listed);
  const activeTable = orderedTables.find((table) => table.name === place.table) ?? orderedTables[0];
  const contextKeys = new Set(selection.filter((item) => item.autoAdded).map(sarObjectKey));
  const isContext = (object: SarObjectRef) => Number(contextKeys.has(sarObjectKey(object)));
  // The table shows its context-only rows last.
  const knownObjects: SarObjectRef[] = [...selection, ...candidates].sort((a, b) => isContext(a) - isContext(b));
  if (activeTable && place.object) knownObjects.push({ table: activeTable.name, objectId: place.object });
  const objectLabels = useSarObjectLabels(dataModel, ready ? knownObjects : []);
  const selectionDisabled = frozen || generating;
  const changeSuggestion =
    prefill && !selectionDisabled
      ? (object: { table: string; objectId: string }, state: 'suggested' | 'excluded') =>
          void runAction(() => updateSuggestions.mutateAsync([{ ...object, state }]))
      : undefined;

  useShortcuts([{ hotkey: 'Mod+Enter', action: () => void startGeneration(), enabled: canGenerate }]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-md overflow-y-auto overscroll-y-contain p-md">
        {isSarLocked(sar) ? null : lockState === 'permanent' ? (
          <Callout className="shrink-0" color="purple" icon="lock" iconColor="purple" bordered>
            <div className="flex flex-1 items-center justify-between gap-md">
              <span>{t('sar:inputs.frozen')}</span>
              {sar.generation !== null ? (
                <Button variant="secondary" onClick={onOpenDraft}>
                  {t('sar:inputs.open_draft')}
                </Button>
              ) : null}
            </div>
          </Callout>
        ) : lockState === 'temporary' ? (
          <Callout className="shrink-0" color="orange" icon="lock" iconColor="orange" bordered role="status">
            <div className="flex flex-1 items-center justify-between gap-md">
              <span>{t('sar:inputs.temporarily_locked')}</span>
              {sar.generation !== null ? (
                <Button variant="secondary" onClick={onOpenDraft}>
                  {t('sar:inputs.open_draft')}
                </Button>
              ) : null}
            </div>
          </Callout>
        ) : null}

        {contextTruncated ? (
          <Callout className="shrink-0" color="orange" icon="warning" iconColor="orange" bordered role="status">
            <span>{t('sar:inputs.context_truncated')}</span>
          </Callout>
        ) : null}

        {!selectionLoading && !selectionError ? (
          <div
            aria-label={t('sar:inputs.summary.label')}
            className="border-grey-border bg-grey-background-light flex flex-wrap items-center justify-between gap-sm rounded-lg border px-sm py-xs text-xs"
          >
            <div className="flex flex-wrap items-center gap-xs">
              <Tag size="small" color={declaredCount > 0 ? 'green' : 'grey'}>
                {t('sar:inputs.summary.declared', { count: declaredCount })}
              </Tag>
              <Tag size="small" color="grey">
                {t('sar:inputs.summary.auto_added', { count: autoAddedCount })}
              </Tag>
              <span className="text-grey-secondary">{t('sar:inputs.summary.tables', { count: tableCount })}</span>
            </div>
            {selectionPending ? (
              <span role="status" className="flex items-center gap-xs text-grey-secondary">
                <Spinner className="size-3.5" />
                {t('sar:inputs.saving')}
              </span>
            ) : null}
          </div>
        ) : null}

        {orderedTables.length > 0 ? (
          <Tabs variant="pills" value={activeTable?.name} onValueChange={(table) => onPlaceChange({ table })}>
            {orderedTables.map((table) => {
              const counts = tableCounts.get(table.name);
              const selectedCount = counts?.selected ?? 0;
              const isEmpty = !hasObjects(counts);
              const breakdownTitle =
                counts && selectedCount > 0
                  ? t('sar:inputs.summary.table_breakdown', {
                      declared: counts.declared,
                      autoAdded: counts.autoAdded,
                    })
                  : undefined;
              return (
                <Tabs.Button
                  data-test="sar-table-tab"
                  data-sar-table={table.name}
                  key={table.name}
                  value={table.name}
                  title={breakdownTitle}
                  className={cn(isEmpty && 'opacity-70')}
                >
                  {table.name}
                  {selectedCount > 0 ? <Tabs.Count>{selectedCount}</Tabs.Count> : null}
                </Tabs.Button>
              );
            })}
          </Tabs>
        ) : null}

        {candidatesQuery.isPending || selectionLoading ? (
          <Spinner className="size-5" />
        ) : candidatesQuery.isError || selectionError ? (
          <p className="text-red-primary">{t('common:global_error')}</p>
        ) : activeTable ? (
          <SarTableTab
            key={activeTable.name}
            sarId={sar.id}
            table={activeTable}
            dataModel={dataModel}
            objectLabels={objectLabels}
            candidates={candidates}
            selection={selection}
            disabled={selectionDisabled}
            activeObjectId={place.object}
            onActiveObjectChange={(object) => onPlaceChange({ table: activeTable.name, object })}
            onGoTo={(object) => onPlaceChange({ table: object.table, object: object.objectId })}
            onToggle={toggleSelected}
            onSuggestionChange={changeSuggestion}
          />
        ) : (
          <p className="text-s text-grey-secondary">{t('sar:inputs.tables_empty')}</p>
        )}

        <SarInputsAnalysis sar={sar} />
      </div>
      {frozen ? null : (
        <footer className="border-grey-border flex shrink-0 items-center gap-md border-t px-md py-sm">
          <div className="flex flex-1 flex-col gap-2xs">
            <SarGenerateBlockers blockers={blockers} canEditFormatParameters={canEditFormatParameters} />
            <p id={freezeNoticeId} className="flex items-center gap-xs text-xs text-grey-secondary">
              <Icon icon="lock" className="size-3.5 shrink-0" aria-hidden />
              <span>{t('sar:inputs.freeze_notice')}</span>
            </p>
          </div>
          <ShortcutButton
            data-test="sar-generate"
            tone="primary"
            hotkeys={['Mod+Enter']}
            aria-label={t('sar:inputs.generate')}
            aria-keyshortcuts="Meta+Enter Control+Enter"
            aria-describedby={freezeNoticeId}
            disabled={!canGenerate}
            onClick={() => void startGeneration()}
          >
            {t('sar:inputs.generate')}
          </ShortcutButton>
        </footer>
      )}
    </div>
  );
}
