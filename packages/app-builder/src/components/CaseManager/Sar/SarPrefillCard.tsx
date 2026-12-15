import {
  isSarJobRunning,
  isSarLocked,
  type Sar,
  type SarObjectRef,
  type SarQuestion,
  sarObjectKey,
} from '@app-builder/models/sar';
import { sarPrefillBriefing } from '@app-builder/models/sar-agent';
import { useSarCandidatesQuery } from '@app-builder/queries/sar/candidates';
import { useStartSarPrefillMutation } from '@app-builder/queries/sar/generate';
import { isRedirect } from '@tanstack/react-router';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, Tag } from 'ui-design-system';
import { useSarInputs } from './useSarInputs';

/**
 * Figma A1–A2 · The standalone pre-fill before the first Draft: start it, retry it, then a blocking-first briefing of
 * what it left to decide. Its live progress is the Working card; the Inputs stay browsable meanwhile.
 */
export function PrefillCard({
  sar,
  questions,
  onJumpToObject,
}: {
  sar: Sar;
  questions: SarQuestion[];
  onJumpToObject: (object: SarObjectRef) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const startPrefill = useStartSarPrefillMutation(sar);
  const candidatesQuery = useSarCandidatesQuery(sar.id);
  const { selection, frozen } = useSarInputs();

  if (sar.generation !== null || isSarLocked(sar)) return null;
  const prefill = sar.prefill;
  if (prefill && isSarJobRunning(prefill.status)) return null;

  const handleStart = async () => {
    try {
      await startPrefill.mutateAsync();
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  if (prefill === null || prefill.status === 'failed') {
    if (frozen) return null;
    return (
      <Card color="purple" className="flex flex-col gap-sm p-2.5 text-xs">
        <span className="text-2xs text-purple-primary font-semibold uppercase">
          {t('sar:panel.agent.prefill.title')}
        </span>
        <p className={prefill ? 'text-red-primary' : 'text-grey-secondary'}>
          {prefill ? (prefill.error ?? t('sar:panel.agent.prefill.failed')) : t('sar:panel.agent.prefill.intro')}
        </p>
        <Button
          variant="primary"
          size="small"
          className="self-start"
          disabled={startPrefill.isPending}
          onClick={() => void handleStart()}
        >
          {t(prefill ? 'sar:panel.agent.prefill.retry' : 'sar:panel.agent.prefill.start')}
        </Button>
      </Card>
    );
  }

  const selectedKeys = new Set(selection.map(sarObjectKey));
  const { blocking, optional, suggested } = sarPrefillBriefing(questions, candidatesQuery.data ?? [], selectedKeys);
  const firstSuggested = suggested[0];

  return (
    <Card
      as="section"
      color="purple"
      aria-label={t('sar:panel.agent.prefill.done')}
      className="flex flex-col gap-sm p-2.5 text-xs"
    >
      <span className="text-2xs text-purple-primary font-semibold uppercase">{t('sar:panel.agent.prefill.done')}</span>
      <ul className="flex flex-col gap-1 text-grey-primary">
        <li className="flex items-center gap-xs">
          <Tag color={blocking.length > 0 ? 'red' : 'green'} size="xs">
            {blocking.length}
          </Tag>
          <span>{t('sar:panel.agent.prefill.blocking', { count: blocking.length })}</span>
        </li>
        {optional.length > 0 ? (
          <li className="flex items-center gap-xs">
            <Tag color="grey" size="xs">
              {optional.length}
            </Tag>
            <span>{t('sar:panel.agent.prefill.optional', { count: optional.length })}</span>
          </li>
        ) : null}
        {suggested.length > 0 ? (
          <li className="flex items-center gap-xs">
            <Tag color="purple" size="xs">
              {suggested.length}
            </Tag>
            <span>{t('sar:panel.agent.prefill.suggested', { count: suggested.length })}</span>
          </li>
        ) : null}
      </ul>
      {firstSuggested ? (
        <Button
          variant={blocking.length > 0 ? 'secondary' : 'primary'}
          size="small"
          className="self-start"
          onClick={() => onJumpToObject({ table: firstSuggested.table, objectId: firstSuggested.objectId })}
        >
          {t('sar:panel.agent.prefill.review_suggestions')}
        </Button>
      ) : null}
    </Card>
  );
}
