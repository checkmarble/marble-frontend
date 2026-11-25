import { BreadCrumbLink, type BreadCrumbProps } from '@app-builder/components/Breadcrumbs';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getDataModel } from '@app-builder/server/data-model';
import { DataModelContextProvider } from '@app-builder/services/data/data-model';
import { getDataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';

const casesLayoutLoader = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async function casesLayoutLoader({ context }) {
    const { user } = context;

    const dataModel = await getDataModel(context.api);

    const dataModelPermissions = getDataModelPermissions(user);
    return { dataModel, dataModelPermissions };
  });

export const Route = createFileRoute('/_app/_builder/cases')({
  staticData: {
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => {
        const { t } = useTranslation(['navigation']);
        return (
          <BreadCrumbLink to="/cases" isLast={isLast}>
            {t('navigation:case_manager')}
          </BreadCrumbLink>
        );
      },
    ],
  },
  loader: () => casesLayoutLoader(),
  component: CasesLayout,
});

function CasesLayout() {
  const { dataModel, dataModelPermissions } = Route.useLoaderData();

  return (
    <DataModelContextProvider dataModel={dataModel} permissions={dataModelPermissions}>
      <Outlet />
    </DataModelContextProvider>
  );
}
