import { ErrorComponent } from '@bo/components/common/ErrorComponent';
import { OrganizationIndexesPage } from '@bo/components/pages/organization.indexes';
import { listOrganizationIndexesQueryOptions } from '@bo/data/organization';
import { noop } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/_private/organizations/$orgId/indexes')({
  component: RouteComponent,
  loader: ({ params, context }) => {
    context.queryClient.query(listOrganizationIndexesQueryOptions(params.orgId)).catch(noop);
  },
  errorComponent: ({ error }) => {
    return <ErrorComponent message="Something went wrong while fetching the organization indexes" />;
  },
});

function RouteComponent() {
  const { orgId } = Route.useParams();

  return <OrganizationIndexesPage orgId={orgId} />;
}
