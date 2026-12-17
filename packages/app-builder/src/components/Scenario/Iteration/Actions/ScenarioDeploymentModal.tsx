import { Callout } from '@app-builder/components/Callout';
import { useDetectionScenarioData } from '@app-builder/hooks/routes-layout-data';
import { comparableIterations, defaultComparisonBase } from '@app-builder/models/scenario/iteration-diff';
import { ScenarioIterationRuleMetadata } from '@app-builder/models/scenario/iteration-rule';
import { useActivateIterationMutation } from '@app-builder/queries/scenarios/activate-iteration';
import { useCommitIterationMutation } from '@app-builder/queries/scenarios/commit-iteration';
import { usePrepareIterationMutation } from '@app-builder/queries/scenarios/prepare-iteration';
import { usePublicationPreparationStatusQuery } from '@app-builder/queries/scenarios/publication-preparation-status';
import { useRuleSnoozesQuery } from '@app-builder/queries/scenarios/rule-snoozes';
import { VERSION_NOTE_MAX_LENGTH } from '@app-builder/schemas/scenarios';
import { useRouter } from '@tanstack/react-router';
import { type TFunction } from 'i18next';
import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Button, Modal, StepProgressBar, Tooltip } from 'ui-design-system';
import { Icon, type IconName } from 'ui-icons';
import { DeploymentChanges } from './DeploymentChanges';
import { RuleSnoozeDetail } from './RuleSnoozeDetail';

type DeploymentStep = 'draft' | 'commit' | 'prepare' | 'activate';

type DeploymentIteration = {
  id: string;
  type: 'draft' | 'version' | 'live version';
  isValid: boolean;
  status: 'required' | 'ready_to_activate';
};

type ScenarioDeploymentModalProps = {
  scenario: { id: string; isLive: boolean };
  iteration: DeploymentIteration;
  isPreparationServiceOccupied: boolean;
  rulesMetadata: ScenarioIterationRuleMetadata[];
};

type Bullet = { text: string; tooltip?: string };
type DeploymentStepDefinition = { key: DeploymentStep; label: string; isCurrent: boolean };

const PREPARATION_POLL_INTERVAL_MS = 2_000;
const VERSION_NOTE_REMAINING_THRESHOLD = 500;
const PREPARATION_WAIT_CALLOUT_DELAY_MS = 1_000;

function* generateDeploymentSteps(
  iteration: DeploymentIteration,
  includePreparationStep: boolean,
  t: TFunction<['common', 'scenarios']>,
): Generator<DeploymentStepDefinition> {
  yield {
    key: 'draft',
    label: t('scenarios:deployment_modal.steps.draft'),
    isCurrent: false,
  };
  yield {
    key: 'commit',
    label: t('scenarios:deployment_modal.steps.commit'),
    isCurrent: iteration.type === 'draft',
  };
  if (includePreparationStep) {
    yield {
      key: 'prepare',
      label: t('scenarios:deployment_modal.steps.prepare'),
      isCurrent: iteration.type !== 'draft' && iteration.status === 'required',
    };
  }
  yield {
    key: 'activate',
    label: t('scenarios:deployment_modal.steps.activate'),
    isCurrent: iteration.type !== 'draft' && iteration.status === 'ready_to_activate',
  };
}

export function ScenarioDeploymentModal({
  scenario,
  iteration,
  isPreparationServiceOccupied,
  rulesMetadata,
}: ScenarioDeploymentModalProps) {
  const { t } = useTranslation(['common', 'scenarios']);
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPreparationPollingStarted, setIsPreparationPollingStarted] = useState(false);
  const [shouldPersistPreparationStep, setShouldPersistPreparationStep] = useState(false);
  const [showPreparationWaitCallout, setShowPreparationWaitCallout] = useState(false);
  const [versionNote, setVersionNote] = useState('');
  const router = useRouter();
  const { currentScenario, scenarioIterations } = useDetectionScenarioData();

  const commitMutation = useCommitIterationMutation(scenario.id, iteration.id);
  const prepareMutation = usePrepareIterationMutation(scenario.id, iteration.id);
  const activateMutation = useActivateIterationMutation(scenario.id, iteration.id);
  const ruleSnoozesQuery = useRuleSnoozesQuery(scenario.id, iteration.id);

  const publicationPreparationStatusQuery = usePublicationPreparationStatusQuery(scenario.id, iteration.id, {
    enabled: isPreparationPollingStarted && iteration.status !== 'ready_to_activate',
    refetchInterval: (query) => {
      if (!isPreparationPollingStarted) return false;
      if (query.state.data?.status === 'ready_to_activate') return false;
      return PREPARATION_POLL_INTERVAL_MS;
    },
  });

  const effectiveIteration: DeploymentIteration = {
    ...iteration,
    status: publicationPreparationStatusQuery.data?.status ?? iteration.status,
  };
  const steps = Array.from(
    generateDeploymentSteps(effectiveIteration, iteration.status === 'required' || shouldPersistPreparationStep, t),
  );
  const currentStepKey = steps.find((step) => step.isCurrent)?.key;
  const currentStep: Exclude<DeploymentStep, 'draft'> =
    currentStepKey === 'commit' || currentStepKey === 'prepare' ? currentStepKey : 'activate';
  const hasActivationBecomeAvailable = effectiveIteration.status === 'ready_to_activate';
  const isWaitingForActivation = isPreparationPollingStarted && !hasActivationBecomeAvailable;

  // Reset the error whenever the flow advances to a new step.
  useEffect(() => {
    setErrorMessage(null);
  }, [currentStep]);

  useEffect(() => {
    setIsPreparationPollingStarted(false);
    setShouldPersistPreparationStep(false);
    setShowPreparationWaitCallout(false);
    setVersionNote('');
  }, [iteration.id]);

  useEffect(() => {
    if (!isPreparationPollingStarted || !hasActivationBecomeAvailable) return;

    setIsPreparationPollingStarted(false);
    router.invalidate();
  }, [hasActivationBecomeAvailable, isPreparationPollingStarted, router]);

  useEffect(() => {
    if (!isWaitingForActivation) {
      setShowPreparationWaitCallout(false);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setShowPreparationWaitCallout(true);
    }, PREPARATION_WAIT_CALLOUT_DELAY_MS);

    return () => clearTimeout(timeoutId);
  }, [isWaitingForActivation]);

  const activeMutation =
    currentStep === 'commit' ? commitMutation : currentStep === 'prepare' ? prepareMutation : activateMutation;
  const isPending =
    activeMutation.isPending || isWaitingForActivation || (currentStep === 'activate' && ruleSnoozesQuery.isPending);

  const action: { label: string; icon: IconName } =
    currentStep === 'commit'
      ? { label: t('scenarios:deployment_modal.commit.button'), icon: 'commit' }
      : currentStep === 'prepare'
        ? { label: t('scenarios:deployment_modal.prepare.button'), icon: 'queue-list' }
        : { label: t('scenarios:deployment_modal.activate.button'), icon: 'pushtolive' };

  // The commit step compares the draft with the live (or latest) version, the activate step compares
  // the version being activated with the current live version.
  const baseCandidates = comparableIterations(scenarioIterations);
  const currentIteration = scenarioIterations.find(({ id }) => id === iteration.id);
  const liveVersion = baseCandidates.find(({ type }) => type === 'live version');
  const changeSummaryBase =
    currentStep === 'commit'
      ? currentIteration && defaultComparisonBase(baseCandidates, currentIteration)
      : liveVersion;
  const baseDescription =
    currentStep === 'activate'
      ? t('scenarios:deployment_modal.changes.current_live')
      : changeSummaryBase?.type !== 'live version'
        ? t('scenarios:deployment_modal.changes.latest_none_live')
        : undefined;
  // The backend numbers a committed draft after the highest version.
  const nextVersion = Math.max(0, ...scenarioIterations.map(({ version }) => version ?? 0)) + 1;
  const stepVersion = currentStep === 'commit' ? nextVersion : (currentIteration?.version ?? nextVersion);
  const versionNoteRemaining = VERSION_NOTE_MAX_LENGTH - versionNote.length;

  const title = t(`scenarios:deployment_modal.${currentStep}.title`, { version: stepVersion });
  const submitLabel =
    currentStep === 'prepare'
      ? action.label
      : t(`scenarios:deployment_modal.${currentStep}.submit`, { version: stepVersion });

  const prepareBullets: Bullet[] = [
    {
      text: t('scenarios:deployment_modal.prepare.activate_to_go_in_prod'),
      tooltip: t('scenarios:deployment_modal.prepare.activate_to_go_in_prod.tooltip'),
    },
    { text: t('scenarios:deployment_modal.prepare.preparation_is_async') },
  ];

  // Trigger gating mirrors the previous per-step buttons.
  const gating: { disabled: boolean; tooltip: string | null; variant: 'primary' | 'destructive' } = !iteration.isValid
    ? {
        disabled: true,
        tooltip: t(`scenarios:deployment_modal.${currentStep}.validation_error`),
        variant: currentStep === 'prepare' ? 'destructive' : 'primary',
      }
    : currentStep === 'prepare' && isPreparationServiceOccupied
      ? {
          disabled: true,
          tooltip: t('scenarios:deployment_modal.prepare.preparation_service_occupied'),
          variant: 'primary',
        }
      : { disabled: false, tooltip: null, variant: 'primary' };

  const handleAction = async () => {
    setErrorMessage(null);
    try {
      if (currentStep === 'commit') {
        const res = await commitMutation.mutateAsync({
          draftIsReadOnly: true,
          activateToGoInProd: true,
          changeIsImmediate: true,
          versionNote,
        });
        if (res?.error) {
          setErrorMessage(
            res.error === 'validation_error'
              ? t('scenarios:deployment_modal.commit.validation_error')
              : t('common:errors.unknown'),
          );
          return;
        }
      } else if (currentStep === 'prepare') {
        const res = await prepareMutation.mutateAsync({ activateToGoInProd: true, preparationIsAsync: true });
        if (res?.error) {
          setErrorMessage(
            res.error === 'preparation_service_occupied'
              ? t('scenarios:deployment_modal.prepare.preparation_service_occupied')
              : t('common:errors.unknown'),
          );
          return;
        }
        setShouldPersistPreparationStep(true);
        setIsPreparationPollingStarted(true);
        return;
      } else {
        const res = await activateMutation.mutateAsync({ willBeLive: true, changeIsImmediate: true });
        if (res?.error) {
          setErrorMessage(getActivateErrorMessage(res.error, t));
          return;
        }
      }
      router.invalidate();
    } catch {
      setErrorMessage(t('common:errors.unknown'));
    }
  };

  const triggerButton = (
    <Button
      className="flex-1"
      variant={gating.variant}
      size="medium"
      disabled={gating.disabled}
      onClick={() => setOpen(true)}
    >
      <Icon icon={action.icon} className="size-5" />
      {action.label}
    </Button>
  );

  return (
    <>
      {gating.tooltip ? (
        <Tooltip.Default className="text-xs" content={gating.tooltip}>
          {triggerButton}
        </Tooltip.Default>
      ) : (
        triggerButton
      )}
      <Modal.Root
        open={open}
        onOpenChange={(nextOpen) => {
          if (!isPending) setOpen(nextOpen);
        }}
      >
        <Modal.Content
          className="max-w-[560px]"
          onInteractOutside={(event) => {
            if (isPending) event.preventDefault();
          }}
          onEscapeKeyDown={(event) => {
            if (isPending) event.preventDefault();
          }}
        >
          <Modal.Title>
            <span className="flex flex-col gap-2xs">
              {title}
              <span className="text-s text-grey-secondary font-medium">{currentScenario.name}</span>
            </span>
          </Modal.Title>
          <div className="text-s flex flex-col gap-lg p-lg">
            <StepProgressBar steps={steps} value={currentStep} isPending={isPending} />
            {currentStep !== 'prepare' ? (
              <section className="flex flex-col gap-sm">
                <h3 className="font-semibold">{t(`scenarios:deployment_modal.${currentStep}.changes_title`)}</h3>
                {changeSummaryBase ? (
                  <DeploymentChanges
                    scenarioId={scenario.id}
                    base={changeSummaryBase}
                    targetIterationId={iteration.id}
                    baseDescription={baseDescription}
                  />
                ) : (
                  <Callout color="purple" icon="tip" iconColor="purple" bordered>
                    {t(`scenarios:deployment_modal.${currentStep}.no_base`)}
                  </Callout>
                )}
              </section>
            ) : null}
            {currentStep === 'commit' ? (
              <>
                <div className="flex flex-col gap-xs">
                  <label htmlFor="version-note" className="text-grey-secondary text-xs font-medium">
                    {t('scenarios:deployment_modal.commit.version_note.label')}
                  </label>
                  {/* A plain textarea: the design system's TextArea grows with its content. */}
                  <textarea
                    id="version-note"
                    aria-describedby="version-note-hint version-note-remaining"
                    value={versionNote}
                    onChange={(event) => setVersionNote(event.target.value)}
                    placeholder={t('scenarios:deployment_modal.commit.version_note.placeholder')}
                    maxLength={VERSION_NOTE_MAX_LENGTH}
                    disabled={isPending}
                    className="text-s text-grey-primary placeholder:text-grey-disabled disabled:bg-grey-background border-grey-border focus:border-purple-primary h-[104px] w-full resize-none overflow-y-auto rounded-sm border p-sm outline-hidden"
                  />
                  <div className="flex items-start justify-between gap-md text-xs">
                    <p id="version-note-hint" className="text-grey-secondary">
                      {t('scenarios:deployment_modal.commit.version_note.hint')}
                    </p>
                    <p
                      id="version-note-remaining"
                      className="text-grey-secondary shrink-0 font-medium"
                      aria-live="polite"
                    >
                      {versionNoteRemaining <= VERSION_NOTE_REMAINING_THRESHOLD
                        ? t('scenarios:deployment_modal.commit.version_note.remaining', { count: versionNoteRemaining })
                        : null}
                    </p>
                  </div>
                </div>
                <Callout color="grey" icon="tip" bordered align="start">
                  <span>
                    <Trans
                      t={t}
                      i18nKey="scenarios:deployment_modal.commit.callout"
                      values={{ version: stepVersion }}
                      components={{ Version: <strong className="font-semibold" /> }}
                    />
                  </span>
                </Callout>
              </>
            ) : null}
            {currentStep === 'activate' ? (
              <>
                <Callout color="orange" icon="warning" iconColor="orange" bordered align="start">
                  {liveVersion
                    ? t('scenarios:deployment_modal.activate.replace_live', {
                        version: stepVersion,
                        liveVersion: liveVersion.version,
                      })
                    : t('scenarios:deployment_modal.activate.first_live', { version: stepVersion })}
                </Callout>
                <div className="min-h-6 w-full font-medium">
                  <RuleSnoozeDetail scenarioId={scenario.id} iterationId={iteration.id} rulesMetadata={rulesMetadata} />
                </div>
              </>
            ) : null}
            {currentStep === 'prepare' ? (
              <div className="flex flex-col gap-md font-medium">
                <p className="font-semibold">{t('scenarios:deployment_modal.prepare.confirm')}</p>
                <ul className="flex list-disc flex-col gap-md ps-lg">
                  {prepareBullets.map((bullet) => (
                    <li key={bullet.text}>
                      <span className="inline-flex items-center gap-sm">
                        {bullet.text}
                        {bullet.tooltip ? (
                          <Tooltip.Default content={<p className="max-w-60">{bullet.tooltip}</p>}>
                            <Icon icon="tip" className="hover:text-purple-primary text-purple-disabled size-5" />
                          </Tooltip.Default>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {showPreparationWaitCallout ? (
              <Callout color="purple" icon="tip">
                {t('scenarios:deployment_modal.prepare.waiting_for_activation')}
              </Callout>
            ) : null}
            {errorMessage ? <p className="text-red-primary font-medium">{errorMessage}</p> : null}
          </div>
          <Modal.Footer>
            <Modal.FooterButton
              isCloseButton
              label={t('common:cancel')}
              disabled={isPending}
              onClick={() => setOpen(false)}
            />
            <Modal.FooterButton
              label={submitLabel}
              disabled={isPending || !iteration.isValid}
              onClick={handleAction}
              isLoading={isPending}
              leadingIcon={action.icon}
            />
          </Modal.Footer>
        </Modal.Content>
      </Modal.Root>
    </>
  );
}

function getActivateErrorMessage(
  error: 'validation_error' | 'preparation_is_required' | 'preparation_service_occupied' | 'is_draft' | 'unknown',
  t: TFunction<['common', 'scenarios']>,
): string {
  switch (error) {
    case 'validation_error':
      return t('scenarios:deployment_modal.activate.validation_error');
    case 'preparation_is_required':
      return t('scenarios:deployment_modal.activate.preparation_is_required_error');
    case 'preparation_service_occupied':
      return t('scenarios:deployment_modal.activate.preparation_service_occupied_error');
    case 'is_draft':
      return t('scenarios:deployment_modal.activate.is_draft_error');
    default:
      return t('common:errors.unknown');
  }
}
