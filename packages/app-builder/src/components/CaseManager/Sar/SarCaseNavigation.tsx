import { isSarStepReachable, SAR_STEPS, type SarSummary } from '@app-builder/models/sar';
import { useCaseSarsQuery } from '@app-builder/queries/sar/case-sars';
import { useSarQuery } from '@app-builder/queries/sar/sar';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { Link, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Tabs } from 'ui-design-system';
import { CreateSarPopover } from './CreateSarPopover';
import { sarStatusLabelKey } from './SarLifecycle';
import { useSarNavigation } from './useSarNavigation';

/** Create SAR, offered while the case has no current SAR: never over a Pending or In review one. */
export function SarCreateAction({
  caseId,
  caseName,
  inboxName,
}: {
  caseId: string;
  caseName: string;
  inboxName: string;
}) {
  const navigate = useNavigate();
  const caseSarsQuery = useCaseSarsQuery(caseId);

  if (caseSarsQuery.isPending || caseSarsQuery.isError || caseSarsQuery.data.current) return null;
  return (
    <CreateSarPopover
      caseId={caseId}
      caseName={caseName}
      inboxName={inboxName}
      onCreated={() =>
        navigate({
          to: '/cases/s/$caseId/sar',
          params: { caseId: fromUUIDtoSUUID(caseId) },
          search: { step: 'inputs' },
        })
      }
    />
  );
}

export function SarTabLink({ caseId }: { caseId: string }) {
  const caseSarsQuery = useCaseSarsQuery(caseId);
  const latest = caseSarsQuery.data?.history[0];

  if (caseSarsQuery.data?.current) return <CurrentSarLink sarId={caseSarsQuery.data.current.id} />;
  if (latest) return <HistorySarLink latest={latest} />;
  return null;
}

function CurrentSarLink({ sarId }: { sarId: string }) {
  const { t } = useTranslation(['sar']);
  const { lifecycle } = useSarCapabilities();
  const { data: sar } = useSarQuery(sarId);
  const { resume } = useSarNavigation(sarId);
  const step = sar ? SAR_STEPS.filter((s) => isSarStepReachable(sar, s)).length : 0;
  const label = !sar
    ? t('sar:tab')
    : lifecycle
      ? t('sar:tab_state', { state: t(sarStatusLabelKey[sar.status ?? 'pending']), step, total: SAR_STEPS.length })
      : t('sar:tab_progress', { step, total: SAR_STEPS.length });
  return (
    <Tabs.Link asChild>
      <Link from="/cases/s/$caseId" to="./sar" search={sar ? resume(sar) : { step: 'inputs' }}>
        {label}
      </Link>
    </Tabs.Link>
  );
}

function HistorySarLink({ latest }: { latest: SarSummary }) {
  const { t } = useTranslation(['sar']);
  return (
    <Tabs.Link asChild>
      <Link from="/cases/s/$caseId" to="./sar" search={{ step: 'inputs' }}>
        {latest.status ? t('sar:tab_history', { state: t(sarStatusLabelKey[latest.status]) }) : t('sar:tab')}
      </Link>
    </Tabs.Link>
  );
}
