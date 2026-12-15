import { ErrorComponent, Page, scenarioI18n } from '@app-builder/components';
import { BreadCrumbLink, type BreadCrumbProps, BreadCrumbs } from '@app-builder/components/Breadcrumbs';
import { DiffTag, IterationTags } from '@app-builder/components/Scenario/Iteration/DiffTags';
import { ScenarioSubpageEmptyState, ScenarioSubpageHeading } from '@app-builder/components/Scenario/ScenarioSubpage';
import { useDetectionScenarioData } from '@app-builder/hooks/routes-layout-data';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { type ScenarioIterationSummaryWithType } from '@app-builder/models/scenario/iteration';
import {
  comparableIterations,
  defaultComparisonBase,
  versionsNewestFirst,
} from '@app-builder/models/scenario/iteration-diff';
import { type ScenarioPublication } from '@app-builder/models/scenario/publication';
import { type UserRef } from '@app-builder/models/user';
import { listScenarioPublications } from '@app-builder/server/scenarios';
import { useFormatDateTime } from '@app-builder/utils/format';
import { fromParams, fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import * as Sentry from '@sentry/react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import { Avatar, CtaV2ClassName, cn } from 'ui-design-system';
import { Icon } from 'ui-icons';

// Only the iteration summaries (from the scenario layout) and the publications are loaded: never
// the rules of each iteration. Rule changes are on the compare page.
const historyLoader = createServerFn()
  .middleware([authMiddleware])
  .validator((input: { params?: Record<string, string> } | undefined) => input)
  .handler(async function historyLoader({ data, context }) {
    const scenarioId = fromParams(data?.params ?? {}, 'scenarioId');
    return { publications: await listScenarioPublications(context.api, { scenarioId }) };
  });

export const Route = createFileRoute('/_app/_builder/detection/scenarios/$scenarioId/history')({
  loader: ({ params }) => historyLoader({ data: { params } }),
  staticData: {
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => {
        const { t } = useTranslation(scenarioI18n);
        const { currentScenario } = useDetectionScenarioData();

        return (
          <BreadCrumbLink
            to="/detection/scenarios/$scenarioId/history"
            params={{ scenarioId: fromUUIDtoSUUID(currentScenario.id) }}
            isLast={isLast}
          >
            {t('scenarios:history.title')}
          </BreadCrumbLink>
        );
      },
    ],
  },
  errorComponent: ({ error }) => {
    Sentry.captureException(error);
    return <ErrorComponent error={error} />;
  },
  component: VersionHistory,
});

function useFormatDate() {
  const formatDateTime = useFormatDateTime();
  return (date: string) => formatDateTime(date, { dateStyle: 'medium', timeStyle: 'short' });
}

function VersionHistory() {
  const { t } = useTranslation(scenarioI18n);
  const { scenarioIterations } = useDetectionScenarioData();
  const { publications } = Route.useLoaderData();

  const iterations = comparableIterations(scenarioIterations);
  const draft = iterations.find(({ type }) => type === 'draft');
  const versions = versionsNewestFirst(iterations);
  const liveVersion = versions.find(({ type }) => type === 'live version');
  const publicationsByIteration = R.groupBy(
    R.sortBy(publications, ({ createdAt }) => createdAt),
    ({ scenarioIterationId }) => scenarioIterationId,
  );

  return (
    <Page.Main>
      <Page.Header>
        <BreadCrumbs />
      </Page.Header>
      <Page.Content width="form">
        <div className="flex w-full max-w-[800px] flex-col gap-2xl">
          <ScenarioSubpageHeading title={t('scenarios:history.title')}>
            {versions.length > 0 ? (
              <span className="text-s text-grey-secondary">
                {liveVersion
                  ? t('scenarios:history.summary_live', { count: versions.length, version: liveVersion.version })
                  : t('scenarios:history.summary', { count: versions.length })}
              </span>
            ) : null}
          </ScenarioSubpageHeading>

          {draft ? (
            <HistorySection title={t('scenarios:history.current_draft')}>
              <DraftEntry draft={draft} base={defaultComparisonBase(iterations, draft)} />
            </HistorySection>
          ) : null}

          <HistorySection
            title={versions.length > 0 ? t('scenarios:history.versions_newest_first') : t('scenarios:history.versions')}
          >
            {versions.length > 0 ? (
              <div className="flex flex-col gap-md">
                {versions.map((version, index) => (
                  <VersionEntry
                    key={version.id}
                    version={version}
                    previous={versions[index + 1]}
                    publications={publicationsByIteration[version.id] ?? []}
                  />
                ))}
              </div>
            ) : (
              <ScenarioSubpageEmptyState
                icon="empty-flag"
                title={t('scenarios:history.no_version.title')}
                description={t('scenarios:history.no_version.description')}
              />
            )}
          </HistorySection>
        </div>
      </Page.Content>
    </Page.Main>
  );
}

function HistorySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-sm">
      <h3 className="text-grey-secondary text-xs font-medium">{title}</h3>
      {children}
    </section>
  );
}

function compareSearch(iteration: ScenarioIterationSummaryWithType, base: ScenarioIterationSummaryWithType) {
  return { base: fromUUIDtoSUUID(base.id), target: fromUUIDtoSUUID(iteration.id) };
}

function DraftEntry({
  draft,
  base,
}: {
  draft: ScenarioIterationSummaryWithType;
  base: ScenarioIterationSummaryWithType | undefined;
}) {
  const { t } = useTranslation(scenarioI18n);
  const formatDate = useFormatDate();

  return (
    <article
      aria-label={t('scenarios:history.current_draft')}
      className="bg-surface-card border-grey-placeholder flex flex-wrap items-center justify-between gap-sm rounded-lg border border-dashed p-md"
    >
      <div className="flex flex-col gap-xs">
        <h2 className="flex">
          <DiffTag tone="modified">
            <span className="capitalize">{t('scenarios:draft')}</span>
          </DiffTag>
        </h2>
        <span className="text-s text-grey-secondary">
          {t('scenarios:history.last_update', { date: formatDate(draft.updatedAt) })}
        </span>
      </div>
      {base ? (
        <Link
          to="/detection/scenarios/$scenarioId/compare"
          params={{ scenarioId: fromUUIDtoSUUID(draft.scenarioId) }}
          search={compareSearch(draft, base)}
          className={CtaV2ClassName({ variant: 'secondary', appearance: 'stroked', size: 'small' })}
        >
          {base.type === 'live version'
            ? t('scenarios:history.compare_with_live')
            : t('scenarios:history.compare_with_latest')}
          <Icon icon="arrow-right" aria-hidden className="size-3.5 rtl:rotate-180" />
        </Link>
      ) : null}
    </article>
  );
}

function AuthorLine({ author, date }: { author: UserRef | null; date: string }) {
  const { t } = useTranslation(scenarioI18n);
  const formatDate = useFormatDate();
  const [firstName, ...otherNames] = author?.name.split(' ') ?? [];

  return (
    <span className="text-s text-grey-secondary inline-flex flex-wrap items-center gap-xs">
      {author ? (
        <>
          <Avatar size="xxs" firstName={firstName} lastName={otherNames.at(-1)} className="size-5 text-[8px]" />
          <span className="text-grey-primary font-medium">{author.name}</span>
        </>
      ) : (
        <>
          <span
            aria-hidden
            className="bg-grey-background inline-flex size-5 items-center justify-center rounded-full text-[9px] font-semibold"
          >
            ?
          </span>
          <span className="font-medium">{t('scenarios:history.unknown_author')}</span>
        </>
      )}
      <span aria-hidden>·</span>
      <time dateTime={date}>{formatDate(date)}</time>
    </span>
  );
}

function VersionEntry({
  version,
  previous,
  publications,
}: {
  version: ScenarioIterationSummaryWithType;
  previous: ScenarioIterationSummaryWithType | undefined;
  publications: ScenarioPublication[];
}) {
  const { t } = useTranslation(scenarioI18n);
  const isLive = version.type === 'live version';

  return (
    <article
      aria-label={t('scenarios:history.version_label', { version: version.version })}
      className={cn(
        'bg-surface-card flex min-w-0 flex-col gap-sm rounded-lg border p-md',
        isLive ? 'border-purple-border' : 'border-grey-border',
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-sm">
        <h2 className="flex">
          <IterationTags iteration={version} />
        </h2>
        {previous ? (
          <Link
            to="/detection/scenarios/$scenarioId/compare"
            params={{ scenarioId: fromUUIDtoSUUID(version.scenarioId) }}
            search={compareSearch(version, previous)}
            className="text-purple-primary hover:text-purple-hover text-s inline-flex items-center gap-xs font-medium"
          >
            {t('scenarios:history.compare_with_previous')}
            <Icon icon="arrow-right" aria-hidden className="size-3.5 rtl:rotate-180" />
          </Link>
        ) : null}
      </header>

      {version.versionNote ? (
        <p className="text-s whitespace-pre-line break-words">{version.versionNote}</p>
      ) : (
        <p className="text-s text-grey-secondary">{t('scenarios:history.no_note')}</p>
      )}

      <div className="flex flex-col gap-2xs">
        <span className="text-s text-grey-secondary inline-flex flex-wrap items-center gap-xs">
          {t('scenarios:history.committed_by')}
          {/* A version can't change after its commit: its last update stands in for an unrecorded commit date. */}
          <AuthorLine author={version.committedBy} date={version.committedAt ?? version.updatedAt} />
        </span>
        {version.committedAt ? null : (
          <span className="text-grey-secondary text-xs">{t('scenarios:history.commit_date_missing')}</span>
        )}
      </div>

      {publications.length > 0 ? (
        <div className="flex flex-col gap-xs">
          <span className="text-grey-secondary text-xs font-medium">{t('scenarios:history.publications')}</span>
          <ul className="border-grey-border bg-surface-card rounded-md border">
            {publications.map((publication) => (
              <li
                key={publication.id}
                className="border-grey-border flex flex-wrap items-center gap-sm border-t px-sm py-xs first:border-t-0"
              >
                {publication.publicationAction === 'publish' ? (
                  <DiffTag size="xs" tone="added">
                    {t('scenarios:history.published')}
                  </DiffTag>
                ) : (
                  <DiffTag size="xs" tone="neutral">
                    {t('scenarios:history.unpublished')}
                  </DiffTag>
                )}
                <AuthorLine author={publication.publishedBy} date={publication.createdAt} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
