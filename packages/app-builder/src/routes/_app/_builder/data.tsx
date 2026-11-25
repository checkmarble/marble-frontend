import { Page } from '@app-builder/components';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getDataModel } from '@app-builder/server/data-model';
import { DataModelContextProvider } from '@app-builder/services/data/data-model';
import { getDataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const dataLayoutLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function dataLayout({ context }) {
    const { api, user } = context;

    const dataModel = await getDataModel(api);

    return {
      dataModel,
      dataModelPermissions: getDataModelPermissions(user),
    };
  });

export const Route = createFileRoute('/_app/_builder/data')({
  loader: () => dataLayoutLoader(),
  component: DataLayout,
});

function DataLayout() {
  const { dataModel, dataModelPermissions } = Route.useLoaderData();

  return (
    <Page.Main className="min-h-0 overflow-hidden">
      <DataModelContextProvider dataModel={dataModel} permissions={dataModelPermissions}>
        <Outlet />
      </DataModelContextProvider>
    </Page.Main>
  );
}
