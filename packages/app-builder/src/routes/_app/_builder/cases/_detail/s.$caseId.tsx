import {
  caseDetailBreadcrumbData,
  caseDetailBreadcrumbs,
} from '@app-builder/components/CaseManager/case-detail-breadcrumbs';
import { CommentContext } from '@app-builder/components/CaseManager/hooks/comment-context';
import { CaseManagerPageLayout } from '@app-builder/components/CaseManager/PageLayout';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { adaptPivotObject, getCaseClients } from '@app-builder/models/cases';
import { getCase } from '@app-builder/server/cases';
import { getClient360Tables } from '@app-builder/server/client-360';
import { getDataModel } from '@app-builder/server/data-model';
import { getOrganizationFeatureFlags } from '@app-builder/server/feature-flags';
import { getDataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import { hasCaseAiAssistEntitlement } from '@app-builder/services/entitlements';
import { canEditSarSettings } from '@app-builder/services/navigation-access';
import { fromSUUIDtoUUID } from '@app-builder/utils/short-uuid';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useCallback, useState } from 'react';
import { z } from 'zod/v4';

type InvestigatedClient = { objectId: string; objectType: string };

const beforeLoadFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ caseId: z.string().transform((shortuuid) => fromSUUIDtoUUID(shortuuid)) }))
  .handler(async ({ context, data }) => {
    const [caseDetail, dataModel, pivotObjects, client360Tables, featureFlags] = await Promise.all([
      getCase(context.api, { caseId: data.caseId }),
      getDataModel(context.api),
      context.api
        .getPivotObjectsForCase(data.caseId)
        .then(({ pivot_objects }) => pivot_objects?.map(adaptPivotObject) ?? null),
      getClient360Tables(context.api),
      getOrganizationFeatureFlags(context.api),
    ]);

    const dataModelPermissions = getDataModelPermissions(context.user);
    const userScoringEntitlement = context.entitlements.userScoring;

    return {
      caseDetail,
      dataModel,
      dataModelPermissions,
      pivotObjects: pivotObjects ?? [],
      client360Tables,
      userScoringEntitlement,
      entitlements: context.entitlements,
      sarAvailable: featureFlags.SAR_GENERATION,
      sarAiAvailable: hasCaseAiAssistEntitlement(context.entitlements),
      canEditSarFormatParameters: canEditSarSettings(context.user, featureFlags),
    };
  });

export const Route = createFileRoute('/_app/_builder/cases/_detail/s/$caseId')({
  staticData: {
    BreadCrumbs: caseDetailBreadcrumbs,
  },
  beforeLoad: async ({ params }) => {
    const context = await beforeLoadFn({ data: { caseId: params.caseId } });
    return { ...context, caseClients: getCaseClients(context.pivotObjects, context.caseDetail.entities) };
  },
  loader: ({ context }) => caseDetailBreadcrumbData(context.caseDetail, context.inboxes),
  component: RouteComponent,
});

function RouteComponent() {
  const routeContext = Route.useRouteContext();
  const { inbox } = Route.useLoaderData();
  const caseId = routeContext.caseDetail.id;
  // The route stays mounted when only $caseId changes, so the investigated client is
  // stored with the case it was opened on and dropped as soon as another case is shown.
  const [investigated, setInvestigated] = useState<{ caseId: string; info: InvestigatedClient } | null>(null);
  const currentlyInvestigated = investigated?.caseId === caseId ? investigated.info : null;
  const setCurrentlyInvestigated = useCallback(
    (info: InvestigatedClient | null) => setInvestigated(info ? { caseId, info } : null),
    [caseId],
  );

  return (
    <CommentContext.Provider value={{ info: currentlyInvestigated, set: setCurrentlyInvestigated }}>
      <CaseManagerPageLayout
        {...routeContext}
        sarTargetCase={
          routeContext.sarAvailable
            ? { id: routeContext.caseDetail.id, name: routeContext.caseDetail.name, inboxName: inbox.name }
            : null
        }
      >
        <Outlet />
      </CaseManagerPageLayout>
    </CommentContext.Provider>
  );
}
