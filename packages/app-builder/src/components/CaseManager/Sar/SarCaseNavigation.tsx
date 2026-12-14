import { isSarStepReachable, SAR_STEPS } from '@app-builder/models/sar';
import { useCurrentCaseSarQuery } from '@app-builder/queries/sar/case-sars';
import { useSarQuery } from '@app-builder/queries/sar/sar';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { Link, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Tabs } from 'ui-design-system';
import { CreateSarPopover } from './CreateSarPopover';
import { useSarNavigation } from './useSarNavigation';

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
  const currentSarQuery = useCurrentCaseSarQuery(caseId);

  if (currentSarQuery.isPending || currentSarQuery.isError || currentSarQuery.data) return null;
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
  const currentSarQuery = useCurrentCaseSarQuery(caseId);

  if (!currentSarQuery.data) return null;
  return <CurrentSarLink sarId={currentSarQuery.data.id} />;
}

function CurrentSarLink({ sarId }: { sarId: string }) {
  const { t } = useTranslation(['sar']);
  const { data: sar } = useSarQuery(sarId);
  const { resume } = useSarNavigation(sarId);
  const step = sar ? SAR_STEPS.filter((s) => isSarStepReachable(sar, s)).length : 0;
  return (
    <Tabs.Link asChild>
      <Link from="/cases/s/$caseId" to="./sar" search={sar ? resume(sar) : { step: 'inputs' }}>
        {sar ? t('sar:tab_progress', { step, total: SAR_STEPS.length }) : t('sar:tab')}
      </Link>
    </Tabs.Link>
  );
}
