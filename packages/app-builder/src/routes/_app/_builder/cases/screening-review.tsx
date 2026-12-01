import { ScreeningReviewPage } from '@app-builder/components/Cases/ScreeningReview/ScreeningReviewPage';
import { MY_INBOX_ID } from '@app-builder/constants/inboxes';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { isAdmin } from '@app-builder/models';
import { SCREENING_REVIEW_FILTERS, SCREENING_REVIEW_SEARCH_MAX } from '@app-builder/models/screening-review';
import { listInboxes, listInboxesMetadata } from '@app-builder/server/inboxes';
import { isAccessible, isContinuousScreeningAvailable, isInboxAdmin } from '@app-builder/services/feature-access';
import { createFileRoute, redirect, useLoaderData } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod/v4';

const searchSchema = z.object({
  inboxId: z
    .union([z.literal(MY_INBOX_ID), z.uuid()])
    .optional()
    .catch(undefined),
  filter: z.enum(SCREENING_REVIEW_FILTERS).catch('to_review'),
  q: z.string().trim().max(SCREENING_REVIEW_SEARCH_MAX).optional().catch(undefined),
  hit: z.string().max(200).optional(),
});

const loader = createServerFn()
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { user, entitlements } = context;
    if (!isContinuousScreeningAvailable(entitlements)) throw redirect({ to: '/cases' });
    const [inboxes, inboxNames] = await Promise.all([
      listInboxes(context.api),
      // The names of every inbox of the organization: the user is often not a member of an escalation inbox.
      listInboxesMetadata(context.api).then(
        (metadata) => new Map(metadata.map(({ id, name }) => [id, name])),
        (error: unknown) => {
          if (error instanceof Response) throw error;
          return new Map<string, string>();
        },
      ),
    ]);
    return {
      canViewAdminSections: isAdmin(user) || inboxes.some((item) => isInboxAdmin(user, item)),
      // The backend gives the dismiss permission to admins only.
      canDismissScreenings: isAdmin(user),
      canEditInboxSettings: isAdmin(user),
      inboxes: inboxes.map(({ id, name, escalationInboxId }) => {
        const escalationInboxName = escalationInboxId ? inboxNames.get(escalationInboxId) : undefined;
        return {
          id,
          name,
          ...(escalationInboxId ? { escalationInboxId } : {}),
          ...(escalationInboxName ? { escalationInboxName } : {}),
        };
      }),
    };
  });

export const Route = createFileRoute('/_app/_builder/cases/screening-review')({
  validateSearch: searchSchema,
  loader: () => loader(),
  component: ScreeningReviewRoute,
});

function ScreeningReviewRoute() {
  const search = Route.useSearch();
  const { canViewAdminSections, canDismissScreenings, canEditInboxSettings, inboxes } = Route.useLoaderData();
  // Analysts are restricted to no user scoring access by the layout loader.
  const { featuresAccess } = useLoaderData({ from: '/_app/_builder' });
  const navigate = Route.useNavigate();
  return (
    <ScreeningReviewPage
      search={search}
      canViewAdminSections={canViewAdminSections}
      canViewRiskLevel={isAccessible(featuresAccess.userScoring)}
      // Every decision is written as final until the validation step exists.
      canValidate
      canDismissScreenings={canDismissScreenings}
      canEditInboxSettings={canEditInboxSettings}
      inboxes={inboxes}
      onSearchChange={(next) => {
        void navigate({ search: next, replace: true, resetScroll: false });
      }}
    />
  );
}
