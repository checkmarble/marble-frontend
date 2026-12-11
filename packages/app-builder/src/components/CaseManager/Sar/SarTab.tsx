import { type CaseClient, type CaseDetail } from '@app-builder/models/cases';
import { type DataModel } from '@app-builder/models/data-model';
import { isSarStepReachable, SAR_STEPS, type Sar, type SarDraftTab, type SarStep } from '@app-builder/models/sar';
import { useCurrentCaseSarQuery } from '@app-builder/queries/sar/case-sars';
import { useSarQuestionsQuery } from '@app-builder/queries/sar/draft';
import { useSarQuery } from '@app-builder/queries/sar/sar';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import { type ParseKeys } from 'i18next';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarDraftStep } from './SarDraftStep';
import { type SarInputsPlace, SarInputsStep } from './SarInputsStep';
import { SarReviewStep } from './SarReviewStep';
import { SarSidePanel, type SarSidePanelTab } from './SarSidePanel';

const sarStepLabelKey = {
  inputs: 'sar:steps.inputs',
  draft: 'sar:steps.draft',
  review: 'sar:steps.review',
} as const satisfies Record<SarStep, ParseKeys<['sar']>>;

export type SarTabSearch = { step: SarStep; tab?: SarDraftTab } & SarInputsPlace;

type SarTabProps = {
  caseId: string;
  dataModel: DataModel;
  search: SarTabSearch;
  onSearchChange: (search: SarTabSearch) => void;
  canEditFormatParameters: boolean;
  caseDetail?: CaseDetail;
  caseClients?: CaseClient[];
};

export function SarTab({
  caseId,
  dataModel,
  search,
  onSearchChange,
  canEditFormatParameters,
  caseDetail,
  caseClients,
}: SarTabProps) {
  const { t } = useTranslation(['sar', 'common']);
  const currentSarQuery = useCurrentCaseSarQuery(caseId);

  if (currentSarQuery.isPending) return <SarSkeleton />;
  if (currentSarQuery.isError) return <p className="text-grey-secondary p-md">{t('common:global_error')}</p>;
  if (!currentSarQuery.data) return <p className="text-grey-secondary p-md">{t('sar:empty')}</p>;
  return (
    <SarWorkspace
      sarId={currentSarQuery.data.id}
      dataModel={dataModel}
      search={search}
      onSearchChange={onSearchChange}
      canEditFormatParameters={canEditFormatParameters}
      caseDetail={caseDetail}
      caseClients={caseClients}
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
  dataModel,
  search,
  onSearchChange,
  canEditFormatParameters,
  caseDetail,
  caseClients,
}: Omit<SarTabProps, 'caseId'> & { sarId: string }) {
  const { t } = useTranslation(['sar', 'common']);
  const sarQuery = useSarQuery(sarId);
  const [sidePanelOpen, setSidePanelOpen] = useState(search.step !== 'inputs');
  const [sidePanelTab, setSidePanelTab] = useState<SarSidePanelTab>('questions');
  const [pendingFieldJump, setPendingFieldJump] = useState<{ path: string; nonce: number } | null>(null);
  const [focusedQuestion, setFocusedQuestion] = useState<{ id: string; nonce: number } | null>(null);
  const [focusedFieldPath, setFocusedFieldPath] = useState<string | null>(null);
  const [reviewJobId, setReviewJobId] = useState<string | null>(null);

  const handleJumpToField = useCallback(
    (path: string) => {
      onSearchChange({ step: 'draft', tab: 'facts' });
      setPendingFieldJump({ path, nonce: Date.now() });
    },
    [onSearchChange],
  );

  const handleJumpToObject = useCallback(
    (object: { table: string; objectId: string }) => {
      onSearchChange({ step: 'inputs', table: object.table, object: object.objectId });
    },
    [onSearchChange],
  );

  const handleFixQuestion = useCallback((questionId: string) => {
    setSidePanelOpen(true);
    setSidePanelTab('questions');
    setFocusedQuestion({ id: questionId, nonce: Date.now() });
  }, []);

  const clearFieldJump = useCallback(() => setPendingFieldJump(null), []);
  const clearFocusedQuestion = useCallback(() => setFocusedQuestion(null), []);
  const clearFocusedField = useCallback(() => setFocusedFieldPath(null), []);

  if (sarQuery.isPending) return <SarSkeleton />;
  if (sarQuery.isError) return <p className="text-grey-secondary p-md">{t('common:global_error')}</p>;
  const sar = sarQuery.data;
  const step = isSarStepReachable(sar, search.step) ? search.step : 'inputs';
  const activeJobId =
    sar.activeJobId ??
    reviewJobId ??
    (sar.generation && sar.generation.status !== 'done' && sar.generation.status !== 'failed'
      ? sar.generation.jobId
      : null);

  return (
    <div className="@container/sar flex min-h-0 min-w-0 flex-1 flex-col">
      <div
        className={cn(
          'relative grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-1 gap-md overflow-hidden',
          sidePanelOpen && '@min-[1080px]/sar:grid-cols-[minmax(0,1fr)_400px]',
        )}
      >
        <Card className="flex min-h-0 min-w-0 flex-col overflow-hidden p-0">
          <div className="border-grey-border flex shrink-0 flex-wrap items-center justify-between gap-sm border-b px-md py-md">
            <SarStepper sar={sar} step={step} onStepChange={(next) => onSearchChange({ step: next })} />
            {!sidePanelOpen ? <SidePanelToggle sar={sar} onOpen={() => setSidePanelOpen(true)} /> : null}
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {step === 'inputs' ? (
              <SarInputsStep
                sar={sar}
                dataModel={dataModel}
                place={{ table: search.table, object: search.object }}
                onPlaceChange={(place) => onSearchChange({ step: 'inputs', ...place })}
                onGenerated={() => onSearchChange({ step: 'draft' })}
                onOpenDraft={() => onSearchChange({ step: 'draft' })}
                canEditFormatParameters={canEditFormatParameters}
              />
            ) : null}
            {step === 'draft' ? (
              <SarDraftStep
                sar={sar}
                tab={search.tab ?? 'facts'}
                onTabChange={(tab) => onSearchChange({ step: 'draft', tab })}
                onBack={() => onSearchChange({ step: 'inputs' })}
                onExported={() => onSearchChange({ step: 'review' })}
                onFixQuestion={handleFixQuestion}
                onFocusField={setFocusedFieldPath}
                onReviewJobStarted={setReviewJobId}
                pendingFieldJump={pendingFieldJump}
                onFieldJumpHandled={clearFieldJump}
              />
            ) : null}
            {step === 'review' ? <SarReviewStep sar={sar} onBack={() => onSearchChange({ step: 'draft' })} /> : null}
          </div>
        </Card>
        {sidePanelOpen ? (
          <SarSidePanel
            sar={sar}
            step={step}
            activeJobId={activeJobId}
            tab={sidePanelTab}
            onTabChange={setSidePanelTab}
            onClose={() => setSidePanelOpen(false)}
            onGenerated={() => onSearchChange({ step: 'draft' })}
            onJumpToField={handleJumpToField}
            onJumpToObject={handleJumpToObject}
            focusedFieldPath={focusedFieldPath}
            onClearFocusedField={clearFocusedField}
            focusedQuestion={focusedQuestion}
            onFocusedQuestionHandled={clearFocusedQuestion}
            canEditFormatParameters={canEditFormatParameters}
            caseDetail={caseDetail}
            caseClients={caseClients}
            dataModel={dataModel}
          />
        ) : null}
      </div>
    </div>
  );
}

function SidePanelToggle({ sar, onOpen }: { sar: Sar; onOpen: () => void }) {
  const { t } = useTranslation(['sar']);
  const questionsQuery = useSarQuestionsQuery(sar);
  const openCount = (questionsQuery.data ?? []).filter((question) => question.status === 'open').length;

  return (
    <Button variant="secondary" size="small" aria-expanded={false} onClick={onOpen}>
      <Icon icon="left-panel-open" className="size-4 -scale-x-100" aria-hidden />
      {t('sar:panel.show')}
      {openCount > 0 ? (
        <Tag color="purple" size="small">
          {openCount}
        </Tag>
      ) : null}
    </Button>
  );
}

function SarStepper({ sar, step, onStepChange }: { sar: Sar; step: SarStep; onStepChange: (step: SarStep) => void }) {
  const { t } = useTranslation(['sar']);
  const selection = useSarSelectionQuery(sar.id).data;
  return (
    <nav aria-label={t('sar:steps.label')}>
      <ol className="flex flex-wrap items-center gap-sm text-s">
        {SAR_STEPS.map((s, index) => {
          const current = s === step;
          const complete = index < SAR_STEPS.indexOf(step);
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
                    current
                      ? 'bg-purple-primary text-white'
                      : complete
                        ? 'bg-green-primary text-white'
                        : 'border border-grey-border',
                  )}
                >
                  {complete ? <Icon icon="tick" className="size-3" /> : index + 1}
                </span>
                <span className="flex flex-col items-start">
                  {t(sarStepLabelKey[s])}
                  {s === 'inputs' && selection ? (
                    <span className="text-2xs font-normal text-grey-secondary">
                      {t('sar:steps.selection', {
                        tables: new Set(selection.map((obj) => obj.table)).size,
                        objects: selection.length,
                      })}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
