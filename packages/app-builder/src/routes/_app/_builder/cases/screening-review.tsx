import { ScreeningReviewPage } from '@app-builder/components/Cases/ScreeningReview/ScreeningReviewPage';
import { MY_INBOX_ID } from '@app-builder/constants/inboxes';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { SCREENING_REVIEW_FILTERS, SCREENING_REVIEW_SEARCH_MAX } from '@app-builder/models/screening-review';
import {
  SCREENING_REVIEW_PAGE_SIZE,
  screeningReviewPageQueryKey,
} from '@app-builder/queries/cases/screening-review-page';
import { listInboxes, listInboxesMetadata } from '@app-builder/server/inboxes';
import { hasUserScoringEntitlement } from '@app-builder/services/entitlements';
import { canOpenScreeningReview } from '@app-builder/services/navigation-access';
import {
  canAccessInboxesSettings,
  canDismissContinuousScreening,
  canEditInbox,
} from '@app-builder/services/permissions';
import {
  readScreeningReviewPage,
  type ScreeningReviewPage as ScreeningReviewPageData,
} from '@app-builder/services/screening-review-page';
import type { InfiniteData } from '@tanstack/react-query';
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

const loaderInputSchema = z.object({
  inboxId: z.union([z.literal(MY_INBOX_ID), z.uuid()]).optional(),
  filter: z.enum(SCREENING_REVIEW_FILTERS).default('to_review'),
  q: z.string().trim().max(SCREENING_REVIEW_SEARCH_MAX).optional(),
  preload: z.boolean().default(false),
});

const loader = createServerFn()
  .middleware([authMiddleware])
  .validator(loaderInputSchema)
  .handler(async ({ context, data }) => {
    const { user, entitlements } = context;
    if (!canOpenScreeningReview(user, entitlements)) {
      throw redirect({ to: '/cases' });
    }
    const requestedInboxId = data.inboxId ?? MY_INBOX_ID;
    const [inboxes, inboxNames, initialPage] = await Promise.all([
      listInboxes(context.api),
      // The names of every inbox of the organization: the user is often not a member of an escalation inbox.
      listInboxesMetadata(context.api).then(
        (metadata) => new Map(metadata.map(({ id, name }) => [id, name])),
        (error: unknown) => {
          if (error instanceof Response) throw error;
          return new Map<string, string>();
        },
      ),
      user.actorIdentity.userId
        ? readScreeningReviewPage(context.api, user.actorIdentity.userId, SCREENING_REVIEW_PAGE_SIZE, null, {
            inboxId: requestedInboxId,
            filter: data.filter,
            ...(data.q ? { name: data.q } : {}),
            skipFollowUp: data.preload,
          })
        : undefined,
    ]);
    const inboxValid = requestedInboxId === MY_INBOX_ID || inboxes.some((inbox) => inbox.id === requestedInboxId);
    const initialQuery =
      inboxValid && initialPage && !initialPage.failed && !initialPage.needsFollowUp
        ? {
            inboxId: requestedInboxId,
            filter: data.filter,
            ...(data.q ? { name: data.q } : {}),
            page: initialPage,
          }
        : undefined;
    return {
      canViewAdminSections: canAccessInboxesSettings(user, inboxes),
      // The backend gives the dismiss permission to admins only.
      canDismissScreenings: canDismissContinuousScreening(user),
      inboxes: inboxes.map((inbox) => {
        const { id, name, escalationInboxId } = inbox;
        const escalationInboxName = escalationInboxId ? inboxNames.get(escalationInboxId) : undefined;
        return {
          id,
          name,
          canEditSettings: canEditInbox(user, inbox),
          ...(escalationInboxId ? { escalationInboxId } : {}),
          ...(escalationInboxName ? { escalationInboxName } : {}),
        };
      }),
      initialQuery,
    };
  });

export const Route = createFileRoute('/_app/_builder/cases/screening-review')({
  validateSearch: searchSchema,
  loader: async ({ context, location, preload }) => {
    const initialSearch = searchSchema.parse(location.search);
    const data = await loader({
      data: {
        inboxId: initialSearch.inboxId,
        filter: initialSearch.filter,
        q: initialSearch.q,
        preload,
      },
    });
    if (data.initialQuery) {
      const { inboxId, filter, name, page } = data.initialQuery;
      context.queryClient.setQueryData<InfiniteData<ScreeningReviewPageData | undefined, string | null>>(
        screeningReviewPageQueryKey({ inboxId, filter, name }),
        { pages: [page], pageParams: [null] },
      );
    }
    return {
      canViewAdminSections: data.canViewAdminSections,
      canDismissScreenings: data.canDismissScreenings,
      inboxes: data.inboxes,
    };
  },
  component: ScreeningReviewRoute,
});

function ScreeningReviewRoute() {
  const search = Route.useSearch();
  const { canViewAdminSections, canDismissScreenings, inboxes } = Route.useLoaderData();
  const { entitlements } = useLoaderData({ from: '/_app/_builder' });
  const navigate = Route.useNavigate();
  return (
    <ScreeningReviewPage
      search={search}
      canViewAdminSections={canViewAdminSections}
      canViewRiskLevel={hasUserScoringEntitlement(entitlements)}
      // Every decision is written as final until the validation step exists.
      canValidate
      canDismissScreenings={canDismissScreenings}
      inboxes={inboxes}
      onSearchChange={(next) => {
        void navigate({ search: next, replace: true, resetScroll: false });
      }}
    />
  );
}
