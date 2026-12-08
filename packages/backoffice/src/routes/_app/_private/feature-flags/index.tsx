import { FeatureFlagsPage } from '@bo/components/pages/feature-flags';
import { listFeatureFlagsQueryOptions } from '@bo/data/feature-flags';
import { listOrganizationsQueryOptions } from '@bo/data/organization';
import { noop } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/_private/feature-flags/')({
  component: FeatureFlagsPage,
  loader: ({ context }) => {
    context.queryClient.query(listFeatureFlagsQueryOptions()).catch(noop);
    context.queryClient.query(listOrganizationsQueryOptions()).catch(noop);
  },
});
