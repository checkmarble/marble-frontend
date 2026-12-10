import { type DataModel } from '@app-builder/models/data-model';
import { isSarStepReachable, SAR_STEPS, type Sar, type SarStep } from '@app-builder/models/sar';
import { useCurrentCaseSarQuery } from '@app-builder/queries/sar/case-sars';
import { useSarQuery } from '@app-builder/queries/sar/sar';
import { type ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { cn } from 'ui-design-system';
import { SarGenerationStatus } from './SarGenerationStatus';
import { type SarInputsPlace, SarInputsStep } from './SarInputsStep';

const sarStepLabelKey = {
  inputs: 'sar:steps.inputs',
  draft: 'sar:steps.draft',
  review: 'sar:steps.review',
} as const satisfies Record<SarStep, ParseKeys<['sar']>>;

export type SarTabSearch = { step: SarStep } & SarInputsPlace;

type SarTabProps = {
  caseId: string;
  dataModel: DataModel;
  search: SarTabSearch;
  onSearchChange: (search: SarTabSearch) => void;
  canEditFormatParameters: boolean;
};

export function SarTab({ caseId, dataModel, search, onSearchChange, canEditFormatParameters }: SarTabProps) {
  const { t } = useTranslation(['sar', 'common']);
  const currentSarQuery = useCurrentCaseSarQuery(caseId);

  if (currentSarQuery.isPending) return <SarSkeleton />;
  if (currentSarQuery.isError) return <p className="text-grey-secondary p-md">{t('common:global_error')}</p>;
  if (!currentSarQuery.data) return <p className="text-grey-secondary p-md">{t('sar:empty')}</p>;
  return (
    <SarWorkspace
      sarId={currentSarQuery.data.id}
      caseId={caseId}
      dataModel={dataModel}
      search={search}
      onSearchChange={onSearchChange}
      canEditFormatParameters={canEditFormatParameters}
    />
  );
}

const SKELETON_GROUPS = [
  ['w-48', 'w-80', 'w-72', 'w-80', 'w-48'],
  ['w-120', 'w-140', 'w-130', 'w-140', 'w-120'],
  ['w-48', 'w-60', 'w-56', 'w-60', 'w-48'],
];

function SarSkeleton() {
  return (
    <div role="status" aria-busy className="flex flex-col gap-lg p-md">
      {SKELETON_GROUPS.map((widths, group) => (
        <div key={group} className="flex flex-col gap-xs">
          {widths.map((width, line) => (
            <div key={line} className={cn('bg-grey-background h-3 max-w-full animate-pulse rounded-full', width)} />
          ))}
        </div>
      ))}
    </div>
  );
}

function SarWorkspace({
  sarId,
  caseId,
  dataModel,
  search,
  onSearchChange,
  canEditFormatParameters,
}: SarTabProps & { sarId: string }) {
  const { t } = useTranslation(['sar', 'common']);
  const sarQuery = useSarQuery(sarId);

  if (sarQuery.isPending) return <SarSkeleton />;
  if (sarQuery.isError) return <p className="text-grey-secondary p-md">{t('common:global_error')}</p>;
  const sar = sarQuery.data;
  const step = isSarStepReachable(sar, search.step) ? search.step : 'inputs';

  return (
    <div className="border-grey-border bg-surface-card flex flex-col rounded-lg border">
      <div className="border-grey-border border-b p-md">
        <SarStepper sar={sar} step={step} onStepChange={(next) => onSearchChange({ step: next })} />
      </div>
      {step === 'inputs' ? (
        <SarInputsStep
          sar={sar}
          caseId={caseId}
          dataModel={dataModel}
          place={{ tab: search.tab, table: search.table, object: search.object }}
          onPlaceChange={(place) => onSearchChange({ step: 'inputs', ...place })}
          onGenerated={() => onSearchChange({ step: 'draft' })}
          onOpenDraft={() => onSearchChange({ step: 'draft' })}
          canEditFormatParameters={canEditFormatParameters}
        />
      ) : null}
      {step === 'draft' ? (
        <div className="p-md">
          <SarGenerationStatus sar={sar} />
        </div>
      ) : null}
      {step === 'review' ? <p className="text-grey-secondary p-md">{t('sar:review.empty')}</p> : null}
    </div>
  );
}

function SarStepper({ sar, step, onStepChange }: { sar: Sar; step: SarStep; onStepChange: (step: SarStep) => void }) {
  const { t } = useTranslation(['sar']);
  return (
    <nav aria-label={t('sar:steps.label')}>
      <ol className="flex items-center gap-sm text-s">
        {SAR_STEPS.map((s, index) => {
          const current = s === step;
          return (
            <li key={s} className="flex items-center gap-sm">
              {index > 0 ? <span aria-hidden className="h-px w-6 border-b border-dashed border-grey-border" /> : null}
              <button
                type="button"
                disabled={!isSarStepReachable(sar, s)}
                aria-current={current ? 'step' : undefined}
                onClick={() => onStepChange(s)}
                className={cn(
                  'flex items-center gap-sm disabled:cursor-not-allowed disabled:opacity-50',
                  current ? 'text-purple-primary font-medium' : 'text-grey-secondary',
                )}
              >
                <span
                  className={cn(
                    'flex size-5 items-center justify-center rounded-full text-xs',
                    current ? 'bg-purple-primary text-white' : 'bg-purple-background',
                  )}
                >
                  {index + 1}
                </span>
                {t(sarStepLabelKey[s])}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
