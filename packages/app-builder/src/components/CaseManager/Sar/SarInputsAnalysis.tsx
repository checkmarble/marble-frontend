import { Callout } from '@app-builder/components/Callout';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarJobRunning, isSarLocked, type Sar, sarAnalysisAuthor } from '@app-builder/models/sar';
import { sarInputTextField } from '@app-builder/models/sar-schema';
import { useGenerateSarAnalysisMutation, useResumeSarJobMutation } from '@app-builder/queries/sar/generate';
import { useSarJobQuery } from '@app-builder/queries/sar/job';
import { useSarAction } from '@app-builder/queries/sar/sar-write';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarAnalysisEditor } from './SarStructuredContext';
import { useSarInputs } from './useSarInputs';

export function SarInputsAnalysis({ sar }: { sar: Sar }) {
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  // A format without an analyst field has no Analysis to write.
  if (!schemaQuery.data || !sarInputTextField(schemaQuery.data)) return null;
  return (
    <section className="border-grey-border flex flex-col gap-sm border-t pt-md">
      <SarAnalysisEditor sar={sar} actions={<DraftAnalysisAction sar={sar} />} />
      <AnalysisJobStatus sar={sar} />
    </section>
  );
}

function DraftAnalysisAction({ sar }: { sar: Sar }) {
  const { t } = useTranslation(['sar', 'common']);
  const runAction = useSarAction();
  const generate = useGenerateSarAnalysisMutation(sar);
  const { aiAvailable, selection, selectionPending, frozen } = useSarInputs();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const hintId = useId();
  // Once the draft is generated, the Analysis belongs to Draft & edit.
  if (sar.generation !== null || isSarLocked(sar)) return null;

  const author = sarAnalysisAuthor(sar);
  const disabled =
    !aiAvailable || frozen || generate.isPending || selectionPending || selection.length === 0 || author === 'analyst';

  async function start(overwrite: boolean) {
    await runAction(() => generate.mutateAsync({ overwrite }));
    setConfirmOpen(false);
  }

  return (
    <>
      {author === 'analyst' ? (
        <span id={hintId} className="text-xs text-grey-secondary">
          {t('sar:inputs.analysis.analyst_written')}
        </span>
      ) : null}
      <Button
        data-test="sar-analysis-draft"
        size="small"
        variant="secondary"
        disabled={disabled}
        title={aiAvailable ? undefined : t('sar:refusal.sar_ai_unavailable')}
        aria-busy={generate.isPending || undefined}
        aria-describedby={author === 'analyst' ? hintId : undefined}
        onClick={() => (author === 'case_agent' ? setConfirmOpen(true) : void start(false))}
      >
        <Icon
          icon={generate.isPending ? 'spinner' : 'ai-stars'}
          className={generate.isPending ? 'size-3.5 animate-spin' : 'size-3.5'}
          aria-hidden
        />
        {t(author === 'none' ? 'sar:inputs.analysis.draft' : 'sar:inputs.analysis.redraft')}
      </Button>
      <Modal.Root open={confirmOpen} onOpenChange={(open) => !generate.isPending && setConfirmOpen(open)}>
        <Modal.Content>
          <Modal.Title>{t('sar:inputs.analysis.replace_title')}</Modal.Title>
          <p className="p-lg text-s text-grey-secondary">{t('sar:inputs.analysis.replace_description')}</p>
          <Modal.Footer>
            <Modal.FooterButton isCloseButton label={t('common:cancel')} />
            <Modal.FooterButton
              data-test="sar-analysis-replace"
              label={t('sar:inputs.analysis.replace')}
              isLoading={generate.isPending}
              onClick={() => void start(true)}
            />
          </Modal.Footer>
        </Modal.Content>
      </Modal.Root>
    </>
  );
}

function AnalysisJobStatus({ sar }: { sar: Sar }) {
  const { t } = useTranslation(['sar', 'common']);
  const runAction = useSarAction();
  const resume = useResumeSarJobMutation(sar);
  const generation = sar.analysisGeneration;
  const { data: job } = useSarJobQuery(generation?.jobId ?? null);
  if (!generation) return null;
  const status = job?.id === generation.jobId ? job.status : generation.status;

  if (isSarJobRunning(status)) {
    return (
      <p role="status" className="flex items-center gap-xs text-s text-grey-secondary">
        <Spinner className="size-3.5" />
        {t('sar:inputs.analysis.running')}
      </p>
    );
  }
  if (status !== 'failed') return null;
  return (
    <Callout color="red" icon="error" bordered>
      <div className="flex flex-1 items-center justify-between gap-md">
        <div className="flex flex-col">
          <span className="font-medium">{t('sar:inputs.analysis.failed')}</span>
          <span>{job?.lastError ?? generation.error ?? t('common:global_error')}</span>
        </div>
        {isSarLocked(sar) || sar.generation !== null ? null : (
          <Button
            variant="secondary"
            disabled={resume.isPending}
            onClick={() => void runAction(() => resume.mutateAsync(generation.jobId))}
          >
            {t('sar:generation.resume')}
          </Button>
        )}
      </div>
    </Callout>
  );
}
