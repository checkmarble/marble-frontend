import { ContinuousScreeningPage } from '@app-builder/components/CaseManager/ContinuousScreeningPage';
import {
  caseDetailBreadcrumbData,
  caseDetailBreadcrumbs,
} from '@app-builder/components/CaseManager/case-detail-breadcrumbs';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getCase } from '@app-builder/server/cases';
import { closeFalsePositiveCase } from '@app-builder/services/screening-review-decision';
import { fromSUUIDtoUUID } from '@app-builder/utils/short-uuid';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod/v4';

const beforeLoadFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ caseId: z.string().transform((shortuuid) => fromSUUIDtoUUID(shortuuid)) }))
  .handler(async ({ context, data }) => {
    const fetched = await getCase(context.api, { caseId: data.caseId });
    // Marking all matches as No hit closes the case after its write; a closure that failed there is retried here.
    const closed = fetched.status !== 'closed' && (await closeFalsePositiveCase(context.api, fetched));
    const caseDetail = closed ? await getCase(context.api, { caseId: data.caseId }) : fetched;
    const screening = caseDetail.continuousScreenings[0];

    if (!screening) {
      throw redirect({ to: '/cases/inboxes/$inboxId', params: { inboxId: caseDetail.inboxId } });
    }

    return { caseDetail, screening };
  });

export const Route = createFileRoute('/_app/_builder/cases/_detail/m/$caseId/')({
  staticData: {
    BreadCrumbs: caseDetailBreadcrumbs,
  },
  beforeLoad: async ({ params }) => {
    return beforeLoadFn({ data: { caseId: params.caseId } });
  },
  loader: ({ context }) => caseDetailBreadcrumbData(context.caseDetail, context.inboxes),
  component: RouteComponent,
});

function RouteComponent() {
  const { caseDetail, inboxes, screening } = Route.useRouteContext();

  return <ContinuousScreeningPage caseDetail={caseDetail} inboxes={inboxes} screening={screening} />;
}
