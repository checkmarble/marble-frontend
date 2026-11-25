import { getGraphEligibleClients } from '@app-builder/components/CaseManager/graph-pivots';
import { CommentContext } from '@app-builder/components/CaseManager/hooks/comment-context';
import { PivotTabs } from '@app-builder/components/CaseManager/PivotTabs';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { useEffect } from 'react';

export const Route = createFileRoute('/_app/_builder/cases/_detail/s/$caseId/links')({
  component: RouteComponent,
});

function RouteComponent() {
  const { caseClients, dataModel, caseDetail, userScoringEntitlement } = Route.useRouteContext();
  const { set } = CommentContext.useValue();
  const eligibleClients = getGraphEligibleClients(caseClients, dataModel);
  useEffect(() => {
    set(null);
  }, [set]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PivotTabs
        clients={eligibleClients}
        numberedFrom={caseClients}
        to="./links/$pivotValue"
        caseStatus={caseDetail?.status}
        userScoringEntitlement={userScoringEntitlement}
      />
      <div className="flex min-h-0 flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
