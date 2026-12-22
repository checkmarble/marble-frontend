import { SarTab, type SarTabSearch } from '@app-builder/components/CaseManager/Sar/SarTab';
import { SAR_DRAFT_TABS, SAR_STEPS } from '@app-builder/models/sar';
import { createFileRoute, getRouteApi, redirect, useRouter } from '@tanstack/react-router';
import { z } from 'zod/v4';

const sarSearchSchema = z.object({
  step: z.enum(SAR_STEPS).catch('inputs').default('inputs'),
  tab: z.enum(SAR_DRAFT_TABS).optional().catch(undefined),
  table: z.string().max(200).optional().catch(undefined),
  object: z.string().max(200).optional().catch(undefined),
  sar: z.uuid().optional().catch(undefined),
});

const caseRoute = getRouteApi('/_app/_builder/cases/_detail/s/$caseId');

export const Route = createFileRoute('/_app/_builder/cases/_detail/s/$caseId/sar')({
  validateSearch: sarSearchSchema,
  beforeLoad: ({ context }) => {
    if (!context.sarAvailable) {
      throw redirect({ from: '/cases/s/$caseId/sar', to: '../principal' });
    }
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { caseDetail, caseClients, dataModel, canEditSarFormatParameters, sarAiAvailable } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const { inbox } = caseRoute.useLoaderData();

  return (
    <SarTab
      caseDetail={caseDetail}
      caseClients={caseClients}
      dataModel={dataModel}
      search={search}
      // The router's reset scrolls the window instantly after render, which cancels a smooth jump to a field.
      onSearchChange={(next: SarTabSearch) => navigate({ search: next, resetScroll: false })}
      onGoToCase={() => navigate({ to: '../principal' })}
      canEditFormatParameters={canEditSarFormatParameters}
      aiAvailable={sarAiAvailable}
      inboxName={inbox.name}
      onCaseChanged={() => void router.invalidate()}
    />
  );
}
