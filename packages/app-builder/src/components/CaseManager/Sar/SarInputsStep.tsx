import { Callout } from '@app-builder/components/Callout';
import { useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { Spinner } from '@app-builder/components/Spinner';
import { type DataModel } from '@app-builder/models/data-model';
import {
  generateDraftBlockers,
  isSarSelectionFrozen,
  type Sar,
  type SarObjectRef,
  type SarReachedFrom,
  sarFormatFamily,
  sarObjectKey,
} from '@app-builder/models/sar';
import { useSarCandidatesQuery } from '@app-builder/queries/sar/candidates';
import { useSarFormatParametersQuery } from '@app-builder/queries/sar/format-parameters';
import { useGenerateSarMutation } from '@app-builder/queries/sar/generate';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import { useUpdateSarSelectionMutation } from '@app-builder/queries/sar/update-selection';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Tabs } from 'ui-design-system';
import { SarGenerateBlockers } from './SarGenerateBlockers';
import { SarTableTab } from './SarTableTab';

/** Where the analyst is in the Inputs: the table tab, and its active object. */
export type SarInputsPlace = { table?: string; object?: string };

type SarInputsStepProps = {
  sar: Sar;
  dataModel: DataModel;
  place: SarInputsPlace;
  onPlaceChange: (place: SarInputsPlace) => void;
  onGenerated: () => void;
  onOpenDraft: () => void;
  canEditFormatParameters: boolean;
};

export function SarInputsStep({
  sar,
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
  const updateSelection = useUpdateSarSelectionMutation(sar);
  const generate = useGenerateSarMutation(sar);
  const selection = selectionQuery.data ?? [];
  const selectedKeys = new Set(selection.map(sarObjectKey));
  const selectionDisabled = frozen || generate.isPending || updateSelection.isPending;

  const activeTable = dataModel.find((table) => table.name === place.table) ?? dataModel[0];

  /** `promote` re-adds a context-only object so it is declared, instead of removing it. */
  const toggleSelected = (object: SarObjectRef, reachedFrom?: SarReachedFrom, promote = false) => {
    const ref = { table: object.table, objectId: object.objectId };
    const change =
      !promote && selectedKeys.has(sarObjectKey(ref))
        ? { add: [], remove: [ref] }
        : { add: [{ ...ref, reachedFrom }], remove: [] };
    updateSelection.mutateAsync(change).catch(() => toast.error(t('common:errors.unknown')));
  };

  const blockers = generateDraftBlockers({
    selectionCount: selection.length,
    formatParameters: settingsQuery.data ?? null,
  });

  const canGenerate =
    !frozen &&
    blockers.length === 0 &&
    !generate.isPending &&
    !updateSelection.isPending &&
    !selectionQuery.isError &&
    !settingsQuery.isPending;

  const startGeneration = async () => {
    if (!canGenerate) return;
    try {
      if (await generate.mutateAsync()) onGenerated();
    } catch {
      toast.error(t('common:errors.unknown'));
    }
  };

  useShortcuts([{ hotkey: 'Mod+Enter', action: () => void startGeneration(), enabled: canGenerate }]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-md overflow-y-auto overscroll-y-contain p-md">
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
        <Tabs variant="pills" value={activeTable?.name} onValueChange={(table) => onPlaceChange({ table })}>
          {dataModel.map((table) => {
            const count = selection.filter((s) => s.table === table.name).length;
            return (
              <Tabs.Button key={table.name} value={table.name}>
                {table.name}
                {count > 0 ? <Tabs.Count>{count}</Tabs.Count> : null}
              </Tabs.Button>
            );
          })}
        </Tabs>
        {activeTable ? (
          candidatesQuery.isPending || selectionQuery.isPending ? (
            <Spinner className="size-5" />
          ) : candidatesQuery.isError || selectionQuery.isError ? (
            <p className="text-red-primary">{t('common:global_error')}</p>
          ) : (
            <SarTableTab
              key={activeTable.name}
              sarId={sar.id}
              formatKey={sar.formatKey}
              table={activeTable}
              candidates={candidatesQuery.data ?? []}
              selection={selection}
              disabled={selectionDisabled}
              activeObjectId={place.object}
              onActiveObjectChange={(object) => onPlaceChange({ table: activeTable.name, object })}
              onGoTo={(object) => onPlaceChange({ table: object.table, object: object.objectId })}
              onToggle={toggleSelected}
            />
          )
        ) : null}
      </div>
      {frozen ? null : (
        <footer className="border-grey-border flex shrink-0 items-center gap-md border-t px-md py-sm">
          <div className="flex-1">
            <SarGenerateBlockers blockers={blockers} canEditFormatParameters={canEditFormatParameters} />
          </div>
          <Button
            variant="primary"
            aria-keyshortcuts="Meta+Enter Control+Enter"
            disabled={!canGenerate}
            onClick={startGeneration}
          >
            {t('sar:inputs.generate')}
          </Button>
        </footer>
      )}
    </div>
  );
}
