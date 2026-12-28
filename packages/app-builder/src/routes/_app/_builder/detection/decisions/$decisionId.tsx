import {
  CopyToClipboardButton,
  DecisionDetail,
  DecisionRightPanel,
  decisionsI18n,
  ErrorComponent,
  OutcomePanel,
  Page,
  RulesDetail,
} from '@app-builder/components';
import { BreadCrumbLink, type BreadCrumbProps, BreadCrumbs } from '@app-builder/components/Breadcrumbs';
import { DataExplorerPanel } from '@app-builder/components/DataModelExplorer/DataExplorerPanel';
import { DataModelExplorerProvider } from '@app-builder/components/DataModelExplorer/Provider';
import { PivotDetail } from '@app-builder/components/Decisions/PivotDetail';
import { ScorePanel } from '@app-builder/components/Decisions/Score';
import { ScreeningDetail } from '@app-builder/components/Decisions/ScreeningDetail';
import { DecisionDetailTriggerObject } from '@app-builder/components/Decisions/TriggerObjectDetail';
import { pageLayoutGutter } from '@app-builder/components/Page/page-layout';
import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { DataModel, isNotFoundHttpError } from '@app-builder/models';
import { adaptScenarioIteration } from '@app-builder/models/scenario/iteration';
import { Screening } from '@app-builder/models/screening';
import { getDataModel, getIngestedObject, listPivots } from '@app-builder/server/data-model';
import { getDecisionById } from '@app-builder/server/decisions';
import { listDatasets, listScreenings } from '@app-builder/server/screenings';
import { getFixedT } from '@app-builder/services/i18n/i18next.server';
import { setToast } from '@app-builder/services/toast.server';
import { parseParamsSafe } from '@app-builder/utils/input-validation';
import { shortUUIDSchema } from '@app-builder/utils/schema/shortUUIDSchema';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import * as Sentry from '@sentry/react';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import { Button, cn, Panel } from 'ui-design-system';
import { Icon } from 'ui-icons';
import * as z from 'zod/v4';

function isDecisionsListPath(pathname: string) {
  return pathname === '/detection/decisions' || pathname === '/detection/decisions/';
}

function decisionsListRedirectFromReferer(referer: string | null) {
  if (!referer) {
    return '/detection/decisions';
  }

  try {
    const { pathname, search } = new URL(referer);
    if (isDecisionsListPath(pathname)) {
      return pathname + search;
    }
  } catch {
    // Malformed referer URL, use default redirect
  }

  return '/detection/decisions';
}

const handleScreenings = async (screenings: Screening[], api: MarbleCoreApi) => {
  if (screenings.length === 0) {
    return [];
  }

  const { sections } = await listDatasets(api);

  const datasets: Map<string, string> = new Map(
    sections?.flatMap(({ datasets }) => datasets?.map(({ name, title }) => [name, title]) ?? []) ?? [],
  );

  const sanctionsDatasets = [
    ...new Set(screenings.flatMap(({ matches }) => matches.flatMap(({ payload }) => payload.datasets))),
  ];

  return screenings.map(({ matches, ...rest }) => ({
    ...rest,
    matches: matches.map(({ payload, ...rest }) => ({
      ...rest,
      payload: {
        ...payload,
        datasets: payload.datasets
          ?.filter((dataset) => !sanctionsDatasets.includes(dataset))
          .map((dataset) => datasets.get(dataset) ?? dataset),
      },
    })),
  }));
};

const decisionLoader = createServerFn()
  .middleware([authMiddleware])
  .validator((input: { params?: Record<string, string> } | undefined) => input)
  .handler(async function decisionLoader({ context, data }) {
    const request = getRequest();
    const { api } = context;

    const parsedParam = await parseParamsSafe(data?.params ?? {}, z.object({ decisionId: shortUUIDSchema }));
    if (!parsedParam.success) {
      throw new Response(null, { status: 404, statusText: 'Not Found' });
    }

    const t = await getFixedT(request, ['decisions']);

    const currentDecision = await getDecisionById(api, parsedParam.data.decisionId).catch(async (error) => {
      if (isNotFoundHttpError(error)) {
        await setToast({
          type: 'error',
          message: t('decisions:errors.decision_not_found'),
        });

        throw redirect({
          href: decisionsListRedirectFromReferer(request.headers.get('Referer')),
        });
      }
      throw error;
    });

    const independentOperations = Promise.all([
      getDataModel(api).catch(() => [] as DataModel),
      listPivots(api, {}),
      listScreenings(api, { decisionId: parsedParam.data.decisionId }),
    ]);

    const scenarioIteration = adaptScenarioIteration(
      await api.getScenarioIteration(currentDecision.scenario.scenarioIterationId),
    );
    const scenarioRules = scenarioIteration.rules;

    const [dataModel, pivots, screeningResult] = await independentOperations;

    const pivotObjects = await Promise.all(
      currentDecision.pivotValues.map(async ({ id, value }) => {
        if (!id || !value) return null;
        const pivot = pivots.find((p) => p.id === id);
        if (!pivot || pivot.type === 'field') return null;
        const object = await getIngestedObject(api, pivot.pivotTable, value).catch(() => null);
        if (!object) return null;
        return { pivotId: id, value, object };
      }),
    ).then((results) => R.filter(results, R.isNonNullish));

    return {
      decision: currentDecision,
      scenarioRules,
      dataModel,
      pivots,
      pivotObjects,
      screening: await handleScreenings(screeningResult, api),
      isIterationArchived: scenarioIteration.archived,
    };
  });

export const Route = createFileRoute('/_app/_builder/detection/decisions/$decisionId')({
  loader: ({ params }) => decisionLoader({ data: { params } }),
  staticData: {
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => {
        const { t } = useTranslation(['decisions']);
        const { decision } = Route.useLoaderData();

        return (
          <div className="flex items-center gap-md">
            <BreadCrumbLink
              isLast={isLast}
              to="/detection/decisions/$decisionId"
              params={{ decisionId: fromUUIDtoSUUID(decision.id) }}
            >
              <span className="line-clamp-1 text-start">{t('decisions:decision')}</span>
            </BreadCrumbLink>
            <CopyToClipboardButton toCopy={decision.id}>
              <span className="text-s line-clamp-1 max-w-40 font-normal">
                <span className="font-medium">ID</span> {decision.id}
              </span>
            </CopyToClipboardButton>
          </div>
        );
      },
    ],
  },
  errorComponent: ({ error }) => {
    Sentry.captureException(error);
    return <ErrorComponent error={error} />;
  },
  component: DecisionPage,
});

function DecisionPage() {
  const { decision, pivots, pivotObjects, scenarioRules, screening, isIterationArchived, dataModel } =
    Route.useLoaderData();

  const pivotValues = R.pipe(
    decision.pivotValues,
    R.map(({ id, value }) => {
      if (!id || !value) return null;
      const pivot = pivots.find((p) => p.id === id);
      if (!pivot) return null;
      const pivotObject = pivotObjects.find((o) => o.pivotId === id && o.value === value);
      return {
        pivot,
        value,
        object: pivotObject?.object ?? null,
      };
    }),
    R.filter(R.isNonNullish),
  );

  const table = dataModel.find((table) => table.name == decision.triggerObjectType);
  const existingPivotDefinition = pivots.some((pivot) => pivot.baseTable === decision.triggerObjectType);

  return (
    <DataModelExplorerProvider>
      <Panel.Root>
        <Page.Main>
          <Page.Header className="justify-between">
            <BreadCrumbs />
            {!decision.case ? <AddToCase /> : null}
          </Page.Header>
          <Page.Container>
            <Page.Content
              className={cn(
                'grid grid-areas-[aside,main] xl:grid-areas-[main_aside] grid-cols-1 xl:grid-cols-[3fr_1fr]',
                pageLayoutGutter.gap,
              )}
            >
              <div className={cn('flex flex-col area-[main]', pageLayoutGutter.gap)}>
                <DecisionDetail decision={decision} />
                <PivotDetail pivotValues={pivotValues} existingPivotDefinition={existingPivotDefinition} />
                <RulesDetail
                  scenarioId={decision.scenario.id}
                  ruleExecutions={decision.rules}
                  rules={scenarioRules}
                  isIterationArchived={isIterationArchived}
                  explore={{ dataModel, decisionCreatedAt: decision.createdAt }}
                />
                {screening.map((s) => (
                  <ScreeningDetail key={s.id} screening={s} table={table} />
                ))}
              </div>
              <div className={cn('flex flex-col shrink-0 area-[aside]', pageLayoutGutter.gap)}>
                <div className={cn('flex flex-row', pageLayoutGutter.gap)}>
                  <ScorePanel score={decision.score} />
                  <OutcomePanel outcome={decision.outcome} />
                </div>
                <DecisionDetailTriggerObject
                  table={decision.triggerObjectType}
                  triggerObject={decision.triggerObject}
                />
              </div>
            </Page.Content>
          </Page.Container>
        </Page.Main>
        <DecisionRightPanel decisionIds={[decision.id]} />
      </Panel.Root>
      <DataExplorerPanel dataModel={dataModel} />
    </DataModelExplorerProvider>
  );
}

function AddToCase() {
  const { t } = useTranslation(decisionsI18n);
  return (
    <Panel.Trigger asChild>
      <Button variant="primary">
        <Icon icon="plus" className="size-5" />
        {t('decisions:add_to_case')}
      </Button>
    </Panel.Trigger>
  );
}
