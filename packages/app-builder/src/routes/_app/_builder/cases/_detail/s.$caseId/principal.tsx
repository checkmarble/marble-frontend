import { CaseManagerPrincipalPage } from '@app-builder/components/CaseManager/PrincipalPage';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/_builder/cases/_detail/s/$caseId/principal')({
  component: RouteComponent,
});

function RouteComponent() {
  const { caseDetail, dataModel, pivotObjects, inboxes, client360Tables, userScoringEntitlement, entitlements } =
    Route.useRouteContext();

  return (
    // The route keeps this page mounted across cases: start each case with fresh page state.
    <CaseManagerPrincipalPage
      key={caseDetail.id}
      caseDetail={caseDetail}
      dataModel={dataModel}
      pivotObjects={pivotObjects}
      inboxes={inboxes}
      client360Tables={client360Tables}
      userScoringEntitlement={userScoringEntitlement}
      entitlements={entitlements}
    />
  );
}
