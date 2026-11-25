import { Page } from '@app-builder/components';
import { BreadCrumbLink, type BreadCrumbProps, BreadCrumbs } from '@app-builder/components/Breadcrumbs';
import { GraphSessionProvider } from '@app-builder/components/Graph/contexts/GraphSessionContext';
import { GraphAccessPlaceholder } from '@app-builder/components/Graph/GraphAccessPlaceholder';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getDataModel } from '@app-builder/server/data-model';
import { DataModelContextProvider } from '@app-builder/services/data/data-model';
import { getDataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import { hasGraphExplorationEntitlement } from '@app-builder/services/entitlements';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const testGraphLayoutLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function testGraphLayoutLoader({ context }) {
    const { api, user, entitlements } = context;
    const dataModelPermissions = getDataModelPermissions(user);

    const dataModel = await getDataModel(api);
    return {
      dataModel,
      dataModelPermissions,
      hasGraphExplorationEntitlement: hasGraphExplorationEntitlement(entitlements),
    };
  });

export const Route = createFileRoute('/_app/_builder/test-graph')({
  staticData: {
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => (
        <BreadCrumbLink to="/test-graph" isLast={isLast}>
          Test graph
        </BreadCrumbLink>
      ),
    ],
  },
  loader: () => testGraphLayoutLoader(),
  component: TestGraphLayout,
});

function TestGraphLayout() {
  const { dataModel, dataModelPermissions, hasGraphExplorationEntitlement } = Route.useLoaderData();

  if (!hasGraphExplorationEntitlement) {
    return (
      <Page.Main className="min-h-0 overflow-hidden">
        <Page.Header className="h-auto flex-col items-start justify-center gap-sm py-md">
          <BreadCrumbs />
        </Page.Header>
        <Page.Container className="min-h-0 flex flex-1 flex-col">
          <GraphAccessPlaceholder />
        </Page.Container>
      </Page.Main>
    );
  }

  return (
    <DataModelContextProvider dataModel={dataModel} permissions={dataModelPermissions}>
      <GraphSessionProvider>
        <Page.Main className="min-h-0 overflow-hidden">
          <Page.Header className="h-auto flex-col items-start justify-center gap-sm py-md">
            <BreadCrumbs />
          </Page.Header>
          <Page.Container className="min-h-0">
            <Outlet />
          </Page.Container>
        </Page.Main>
      </GraphSessionProvider>
    </DataModelContextProvider>
  );
}
