import { ForbiddenPage } from '@app-builder/components/ForbiddenPage';
import { useBuilderLayoutData } from '@app-builder/hooks/routes-layout-data';
import { OrganizationDetailsContextProvider } from '@app-builder/services/organization/organization-detail';
import { Outlet, useMatches } from '@tanstack/react-router';

export function BuilderContent() {
  const { user, organization, organizations } = useBuilderLayoutData();
  const isAvailableWithoutAccess = useMatches({
    select: (matches) => matches.some(({ staticData }) => staticData.availableWithoutAccess),
  });

  if (organization) {
    return (
      <OrganizationDetailsContextProvider org={organization} currentUser={user} organizations={organizations}>
        <Outlet />
      </OrganizationDetailsContextProvider>
    );
  }
  return isAvailableWithoutAccess ? <Outlet /> : <ForbiddenPage />;
}
