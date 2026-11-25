import { BreadCrumbLink, type BreadCrumbProps } from '@app-builder/components/Breadcrumbs';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getDataModel } from '@app-builder/server/data-model';
import { DataModelContextProvider } from '@app-builder/services/data/data-model';
import { getDataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';

const decisionsLayoutLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function dataLayout({ context }) {
    const { api, user } = context;

    const dataModel = await getDataModel(api);

    const dataModelPermissions = getDataModelPermissions(user);
    return { dataModel, dataModelPermissions };
  });

export const Route = createFileRoute('/_app/_builder/detection/decisions')({
  loader: () => decisionsLayoutLoader(),
  staticData: {
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => {
        const { t } = useTranslation(['navigation']);

        return (
          <BreadCrumbLink to="/detection/decisions" isLast={isLast}>
            {t('navigation:decisions')}
          </BreadCrumbLink>
        );
      },
    ],
  },
  component: DecisionsLayout,
});

function DecisionsLayout() {
  const loaderData = Route.useLoaderData();
  // loaderData can be null if redirect was thrown, but we still render
  if (!loaderData) return null;
  const { dataModel, dataModelPermissions } = loaderData;

  return (
    <DataModelContextProvider dataModel={dataModel} permissions={dataModelPermissions}>
      <Outlet />
    </DataModelContextProvider>
  );
}
