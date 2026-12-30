import { ShortcutButton } from '@app-builder/components/Shortcuts/ShortcutButton';
import { isTypingTarget, ShortcutScope, useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { type CaseClient, type CaseDetail } from '@app-builder/models/cases';
import { type DataModel } from '@app-builder/models/data-model';
import {
  isSarLocked,
  isSarStepReachable,
  SAR_STEPS,
  type Sar,
  type SarDraftTab,
  type SarStep,
} from '@app-builder/models/sar';
import { useCaseSarsQuery } from '@app-builder/queries/sar/case-sars';
import { useSarQuestionsQuery } from '@app-builder/queries/sar/draft';
import { type SarBlockedExport } from '@app-builder/queries/sar/exports';
import { useTrackSarJob } from '@app-builder/queries/sar/job';
import { useSarQuery } from '@app-builder/queries/sar/sar';
import { SarCaseChangeContext } from '@app-builder/queries/sar/sar-write';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { CreateSarPopover } from './CreateSarPopover';
import { SarDraftStep, useCanHideSarFields } from './SarDraftStep';
import { type SarInputsPlace, SarInputsStep } from './SarInputsStep';
import { SarCancelAction, SarComplementTag, SarHistory, SarStateBanner, SarStatusTag } from './SarLifecycle';
import { SarReviewStep } from './SarReviewStep';
import { SarLeaveGuard } from './SarSaveStatus';
import { sarStepLabelKey } from './SarShared';
import { SarShortcutHelp } from './SarShortcutHelp';
import { SarSidePanel, type SarSidePanelTab } from './SarSidePanel';
import { SarInputsContext, useSarInputs, useSarInputsController } from './useSarInputs';
import { useSarNavigation } from './useSarNavigation';

/** `sar` opens a SAR of the history, read-only; without it the tab shows the current SAR. */
export type SarTabSearch = { step: SarStep; tab?: SarDraftTab; sar?: string } & SarInputsPlace;

type SarTabProps = {
  dataModel: DataModel;
  search: SarTabSearch;
  onSearchChange: (search: SarTabSearch) => void;
  onGoToCase: () => void;
  canEditFormatParameters: boolean;
  /** The organization has the Case Agent: without it the SAR stays usable, but nothing can be generated. */
  aiAvailable: boolean;
  caseDetail: CaseDetail;
  caseClients?: CaseClient[];
  inboxName: string;
  /** Refreshes the case (header, list entry, timeline) after a SAR transition. */
  onCaseChanged?: () => void;
};

export function SarTab({
  dataModel,
  search,
  onSearchChange,
  onGoToCase,
  canEditFormatParameters,
  aiAvailable,
  caseDetail,
  caseClients,
  inboxName,
  onCaseChanged,
}: SarTabProps) {
  const { t } = useTranslation(['sar', 'common']);
  const { lifecycle } = useSarCapabilities();
  const caseSarsQuery = useCaseSarsQuery(caseDetail.id);

  if (caseSarsQuery.isPending) return <SarSkeleton />;
  if (caseSarsQuery.isError) return <p className="text-grey-secondary p-md">{t('common:global_error')}</p>;
  const { current, history } = caseSarsQuery.data;
  // A SAR of the history opens read-only; any other id falls back to the current SAR.
  const opened = history.find((summary) => summary.id === search.sar) ?? null;
  const shownId = opened?.id ?? current?.id ?? null;
  const changeSearch = (next: SarTabSearch) => onSearchChange(opened ? { ...next, sar: opened.id } : next);

  function handleCaseChanged(transitioned?: Sar) {
    if (transitioned?.status === 'filed' || transitioned?.status === 'cancelled') {
      onSearchChange(
        transitioned.status === 'filed'
          ? { step: 'review', sar: transitioned.id }
          : { ...search, sar: transitioned.id },
      );
    }
    onCaseChanged?.();
  }

  const workspace = shownId ? (
    <SarCaseChangeContext value={handleCaseChanged}>
      <SarWorkspace
        key={shownId}
        sarId={shownId}
        hasCurrentSar={current !== null}
        onComplementCreated={(created) => {
          onSearchChange({ step: created.generation ? 'draft' : 'inputs' });
          onCaseChanged?.();
        }}
        dataModel={dataModel}
        search={search}
        onSearchChange={changeSearch}
        onGoToCase={onGoToCase}
        canEditFormatParameters={canEditFormatParameters}
        aiAvailable={aiAvailable}
        caseDetail={caseDetail}
        caseClients={caseClients}
      />
    </SarCaseChangeContext>
  ) : null;

  if (!lifecycle) {
    if (!workspace) return <p className="text-grey-secondary p-md">{t('sar:empty')}</p>;
    return <ShortcutScope scope="sar">{workspace}</ShortcutScope>;
  }
  return (
    <ShortcutScope scope="sar">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-md">
        {opened ? (
          <div className="flex shrink-0 items-center gap-sm">
            <Button variant="secondary" size="small" onClick={() => onSearchChange({ step: 'inputs' })}>
              <Icon icon="arrow-left" className="size-4 rtl:-scale-x-100" aria-hidden />
              {current ? t('sar:history.back_to_current') : t('sar:history.back')}
            </Button>
          </div>
        ) : null}
        <SarHistory
          history={history}
          openId={opened?.id ?? null}
          activeSarId={shownId}
          onOpen={(sarId) => onSearchChange({ step: 'review', sar: sarId })}
        />
        {!current && !opened ? (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-sm">
            <p className="text-grey-secondary text-s">
              {history.length > 0 ? t('sar:history.no_current') : t('sar:empty')}
            </p>
            <CreateSarPopover
              targetCase={{ id: caseDetail.id, name: caseDetail.name, inboxName }}
              onCreated={() => {
                onSearchChange({ step: 'inputs' });
                onCaseChanged?.();
              }}
            />
          </div>
        ) : null}
        {workspace}
      </div>
    </ShortcutScope>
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
  hasCurrentSar,
  onComplementCreated,
  dataModel,
  search,
  onSearchChange,
  onGoToCase,
  canEditFormatParameters,
  aiAvailable,
  caseDetail,
  caseClients,
}: Omit<SarTabProps, 'inboxName' | 'onCaseChanged'> & {
  sarId: string;
  hasCurrentSar: boolean;
  onComplementCreated: (created: Sar) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const { lifecycle } = useSarCapabilities();
  const sarQuery = useSarQuery(sarId);
  const [sidePanelOpen, setSidePanelOpen] = useState(true);
  const { place } = useSarNavigation(sarId, search);
  const [sidePanelTab, setSidePanelTab] = useState<SarSidePanelTab>('questions');
  const [pendingFieldJump, setPendingFieldJump] = useState<{ path: string; nonce: number } | null>(null);
  const [focusedQuestion, setFocusedQuestion] = useState<{ id: string; nonce: number } | null>(null);
  const [focusedFieldPath, setFocusedFieldPath] = useState<string | null>(null);
  const { jobId, activeJobId, reviewResultReady, setReviewJobId } = useTrackSarJob(sarQuery.data);
  const [exportBlocked, setExportBlocked] = useState<SarBlockedExport | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [panelActionRequest, setPanelActionRequest] = useState(0);
  // Kept here so the filter survives a step change.
  const [toReviewOnly, setToReviewOnly] = useState(false);
  const canHideFields = useCanHideSarFields(sarId);
  const changeToReviewOnly = useCallback(
    (only: boolean) => {
      if (!only || canHideFields()) setToReviewOnly(only);
    },
    [canHideFields],
  );
  const rootRef = useRef<HTMLDivElement>(null);

  // Keep the current draft tab: the draft step picks Facts or Context from the target path.
  const handleJumpToField = useCallback(
    (path: string) => {
      onSearchChange({ step: 'draft', tab: search.step === 'draft' ? search.tab : undefined });
      setPendingFieldJump({ path, nonce: Date.now() });
    },
    [onSearchChange, search.step, search.tab],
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

  const loaded = sarQuery.isSuccess;
  const step = sarQuery.data && isSarStepReachable(sarQuery.data, search.step) ? search.step : 'inputs';
  const previousStep = SAR_STEPS[SAR_STEPS.indexOf(step) - 1];
  const editing = () => isTypingTarget(document.activeElement) && !!rootRef.current?.contains(document.activeElement);

  useShortcuts(
    [
      { hotkey: '?', action: () => setHelpOpen(true) },
      {
        hotkey: 'Escape',
        // The help closes first, then editing ends on its field, then the side panel closes.
        action: () => {
          if (helpOpen) setHelpOpen(false);
          else if (editing()) leaveEditing();
          else setSidePanelOpen(false);
        },
        when: () => helpOpen || editing() || (sidePanelOpen && !isTypingTarget(document.activeElement)),
        allowWhileTyping: true,
        allowInModal: helpOpen,
      },
      { hotkey: { key: '[' }, action: () => setSidePanelOpen((open) => !open) },
      { hotkey: { key: '(' }, action: () => setSidePanelOpen((open) => !open) },
      {
        hotkey: 'H',
        action: () => {
          setSidePanelOpen(true);
          setSidePanelTab('case');
        },
      },
      { hotkey: 'O', action: onGoToCase },
      {
        hotkey: 'Mod+ArrowLeft',
        action: () => previousStep && onSearchChange(place(previousStep)),
        enabled: !!previousStep,
      },
      ...QUESTION_OPTION_KEYS.map((hotkey, index) => ({
        hotkey,
        action: () => focusedQuestionOption(index)?.click(),
        when: () => !!focusedQuestionOption(index),
      })),
    ],
    loaded,
  );

  if (sarQuery.isPending) return <SarSkeleton />;
  if (sarQuery.isError) return <p className="text-grey-secondary p-md">{t('common:global_error')}</p>;
  const sar = sarQuery.data;
  return (
    <InputsProvider sar={sar} aiAvailable={aiAvailable} onGenerated={() => onSearchChange({ step: 'draft' })}>
      <SarLeaveGuard sarId={sar.id} />
      <div ref={rootRef} className="@container/sar flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          className={cn(
            'relative grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-1 gap-md overflow-hidden',
            sidePanelOpen &&
              'grid-rows-[minmax(0,1fr)_minmax(0,35%)] @min-[1080px]/sar:grid-rows-1 @min-[1080px]/sar:grid-cols-[minmax(0,1fr)_400px]',
          )}
        >
          <Card className="flex min-h-0 min-w-0 flex-col overflow-hidden p-0">
            <div className="border-grey-border flex shrink-0 flex-wrap items-center justify-between gap-sm border-b px-md py-md">
              <SarStepper sar={sar} step={step} onStepChange={(next) => onSearchChange(place(next))} />
              <div className="flex items-center gap-sm">
                <SarComplementTag sar={sar} />
                {lifecycle ? <SarStatusTag status={sar.status} /> : null}
                <SarCancelAction sar={sar} />
                <ShortcutButton
                  tone="ghost"
                  size="small"
                  hotkeys={['?']}
                  aria-keyshortcuts="?"
                  aria-haspopup="dialog"
                  onClick={() => setHelpOpen(true)}
                >
                  {t('sar:shortcuts.open')}
                </ShortcutButton>
                {!sidePanelOpen ? <SidePanelToggle sar={sar} onOpen={() => setSidePanelOpen(true)} /> : null}
              </div>
            </div>
            {isSarLocked(sar) || lifecycle ? (
              <div className="shrink-0 px-md pt-md empty:hidden">
                <SarStateBanner sar={sar} />
              </div>
            ) : null}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {step === 'inputs' ? (
                <SarInputsStep
                  sar={sar}
                  dataModel={dataModel}
                  place={{ table: search.table, object: search.object }}
                  onPlaceChange={(place) => onSearchChange({ step: 'inputs', ...place })}
                  onOpenDraft={() => onSearchChange(place('draft'))}
                  canEditFormatParameters={canEditFormatParameters}
                />
              ) : null}
              {step === 'draft' ? (
                <SarDraftStep
                  sar={sar}
                  tab={search.tab ?? 'facts'}
                  onTabChange={(tab) => onSearchChange({ step: 'draft', tab })}
                  onBack={() => onSearchChange(place('inputs'))}
                  onExported={() => onSearchChange({ step: 'review' })}
                  exportBlocked={exportBlocked}
                  onExportBlockedChange={setExportBlocked}
                  onFixQuestion={handleFixQuestion}
                  onFocusField={setFocusedFieldPath}
                  toReviewOnly={toReviewOnly}
                  onToReviewOnlyChange={changeToReviewOnly}
                  jobId={jobId}
                  reviewResultReady={reviewResultReady}
                  onReviewJobChange={setReviewJobId}
                  pendingFieldJump={pendingFieldJump}
                  onFieldJumpHandled={clearFieldJump}
                />
              ) : null}
              {step === 'review' ? (
                <SarReviewStep
                  sar={sar}
                  onBack={() => onSearchChange(place('draft'))}
                  onFixPath={handleJumpToField}
                  onFixQuestion={handleFixQuestion}
                  exportBlocked={exportBlocked}
                  onExportBlockedChange={setExportBlocked}
                  hasCurrentSar={hasCurrentSar}
                  onComplementCreated={onComplementCreated}
                  panelActionRequest={panelActionRequest}
                />
              ) : null}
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
              onTriggerReviewAction={() => setPanelActionRequest((count) => count + 1)}
              hasCurrentSar={hasCurrentSar}
              onComplementCreated={onComplementCreated}
            />
          ) : null}
        </div>
        <SarShortcutHelp sar={sar} open={helpOpen} onOpenChange={setHelpOpen} />
      </div>
    </InputsProvider>
  );
}

function InputsProvider({
  sar,
  aiAvailable,
  onGenerated,
  children,
}: {
  sar: Sar;
  aiAvailable: boolean;
  onGenerated: () => void;
  children: React.ReactNode;
}) {
  const inputs = useSarInputsController(sar, { aiAvailable, onGenerated });
  return <SarInputsContext.Provider value={inputs}>{children}</SarInputsContext.Provider>;
}

const QUESTION_OPTION_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

function leaveEditing() {
  const element = document.activeElement;
  if (!(element instanceof HTMLElement)) return;
  const field = element.closest<HTMLElement>('[data-sar-field]');
  if (field) field.focus();
  else element.blur();
}

function focusedQuestionOption(index: number): HTMLButtonElement | null {
  const question = document.activeElement?.closest('[data-sar-question]');
  const option = question?.querySelectorAll<HTMLButtonElement>('[data-sar-question-option]')[index];
  return option && !option.disabled ? option : null;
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
  const { declaredCount, autoAddedCount, selectionLoading, selectionError } = useSarInputs();
  return (
    <nav aria-label={t('sar:steps.label')}>
      <ol className="flex flex-wrap items-center gap-sm text-s">
        {SAR_STEPS.map((s, index) => {
          const current = s === step;
          const complete = sar.status === 'filed' || index < SAR_STEPS.indexOf(step);
          return (
            <li key={s} className="flex items-center gap-sm">
              {index > 0 ? <span aria-hidden className="h-px w-6 border-b border-dashed border-grey-border" /> : null}
              <button
                data-test={`sar-step-${s}`}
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
                    complete
                      ? 'bg-green-primary text-white'
                      : current
                        ? 'bg-purple-primary text-white'
                        : 'border border-grey-border',
                  )}
                >
                  {complete ? <Icon icon="tick" className="size-3" /> : index + 1}
                </span>
                <span className="flex flex-col items-start">
                  {t(sarStepLabelKey[s])}
                  {s === 'inputs' && !selectionLoading && !selectionError ? (
                    <span className="text-2xs font-normal text-grey-secondary">
                      {t('sar:steps.declared', {
                        declared: declaredCount,
                        contextCount: autoAddedCount,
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
