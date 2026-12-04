import { createContinuousScreeningConfigSchema } from '@app-builder/components/ContinuousScreening/context/CreationStepper';
import { sanitizeTruthyDatasets } from '@app-builder/components/ListAndTopicConfiguration';
import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { marbleApiErrorMessage } from '@app-builder/models';
import { adaptContinuousScreeningConfig } from '@app-builder/models/continuous-screening';
import {
  markPendingMatchesAsNoHitPayloadSchema,
  reviewMatchPayloadSchema,
} from '@app-builder/schemas/continuous-screenings';
import {
  createConfiguration,
  createObject,
  deleteObject,
  listClientDataIndexing,
  listConfigurations,
  listDatasetUpdates,
  listObjects,
  listUpdateJobs,
  updateConfiguration,
  updateContinuousScreeningMatchStatus,
} from '@app-builder/server/continuous-screening';
import { createInbox, listInboxes } from '@app-builder/server/inboxes';
import { hasContinuousScreeningEntitlement } from '@app-builder/services/entitlements';
import { canReadContinuousScreeningConfig, canReadContinuousScreeningObject } from '@app-builder/services/permissions';
import { markPendingMatchesAsNoHit } from '@app-builder/services/screening-review-decision';
import { redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod/v4';

export const getContinuousScreeningConfigurationFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ stableId: z.string() }))
  .handler(async ({ context, data }) => {
    const config = adaptContinuousScreeningConfig(await context.api.getContinuousScreeningConfig(data.stableId));
    return { config };
  });

export const listContinuousScreeningConfigurationsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { api, entitlements } = context;

    const configurations = hasContinuousScreeningEntitlement(entitlements) ? await listConfigurations(api) : [];
    const inboxes = await listInboxes(api);

    const configurationsWithInbox = configurations.map((config) => {
      const inboxItem = inboxes.find((inbox) => inbox.id === config.inboxId);
      return { ...config, inbox: inboxItem };
    });

    return { configurations: configurationsWithInbox };
  });

export const listContinuousScreeningDatasetUpdatesFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(
    z.object({
      offsetId: z.string().optional(),
      limit: z.number().optional(),
      order: z.enum(['ASC', 'DESC']).optional(),
      sorting: z.string().optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    return listDatasetUpdates(context.api, data);
  });

export const listContinuousScreeningUpdateJobsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(
    z.object({
      offsetId: z.string().optional(),
      limit: z.number().optional(),
      order: z.enum(['ASC', 'DESC']).optional(),
      sorting: z.string().optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    return listUpdateJobs(context.api, data);
  });

export const listContinuousScreeningClientDataIndexingFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(
    z.object({
      offsetId: z.string().optional(),
      limit: z.number().optional(),
      order: z.enum(['ASC', 'DESC']).optional(),
      sorting: z.string().optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    return listClientDataIndexing(context.api, data);
  });

async function getActiveConfigurations(api: MarbleCoreApi, objectType: string, objectId: string) {
  const [objects, configurations] = await Promise.all([
    listObjects(api, { objectType, objectId }),
    listConfigurations(api),
  ]);

  const enrolledStableIds = new Set(objects.map((object) => object.configStableId));
  return configurations.filter((config) => enrolledStableIds.has(config.stableId));
}

export const listActiveConfigsForObjectFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ objectType: z.string(), objectId: z.string() }))
  .handler(async ({ context, data }) => {
    const { api, entitlements, user } = context;

    if (
      !hasContinuousScreeningEntitlement(entitlements) ||
      !canReadContinuousScreeningConfig(user) ||
      !canReadContinuousScreeningObject(user)
    ) {
      return { configurations: [] };
    }

    const activeConfigurations = await getActiveConfigurations(api, data.objectType, data.objectId);

    return { configurations: activeConfigurations };
  });

export const updateObjectMonitoringFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    z.object({
      objectType: z.string(),
      objectId: z.string(),
      configStableIds: z.array(z.string()),
      skipScreen: z.boolean(),
    }),
  )
  .handler(async ({ context, data }) => {
    const { api, entitlements } = context;

    if (!hasContinuousScreeningEntitlement(entitlements)) {
      return { configurations: [] };
    }

    const currentObjects = await listObjects(api, {
      objectType: data.objectType,
      objectId: data.objectId,
    });
    const currentStableIds = new Set(currentObjects.map((object) => object.configStableId));
    const nextStableIds = new Set(data.configStableIds);

    const toDelete = [...currentStableIds].filter((stableId) => !nextStableIds.has(stableId));
    const toCreate = [...nextStableIds].filter((stableId) => !currentStableIds.has(stableId));

    // toDelete and toCreate are disjoint sets of configStableId, so these mutations
    // can safely run concurrently. We use allSettled (rather than all) so that every
    // change is attempted even if some fail, and report any partial failure explicitly.
    // No rollback is performed: the diff is recomputed from live state on each call, so
    // a retry naturally re-applies only the operations that did not succeed.
    const results = await Promise.allSettled([
      ...toDelete.map((configStableId) =>
        deleteObject(api, {
          objectType: data.objectType,
          objectId: data.objectId,
          configStableId,
        }),
      ),
      ...toCreate.map((configStableId) =>
        createObject(api, {
          objectType: data.objectType,
          objectId: data.objectId,
          configStableId,
          skipScreen: data.skipScreen,
        }),
      ),
    ]);

    if (results.some((result) => result.status === 'rejected')) {
      throw new Error('Failed to update object monitoring');
    }

    const activeConfigurations = await getActiveConfigurations(api, data.objectType, data.objectId);

    return { configurations: activeConfigurations };
  });

export const createContinuousScreeningConfigurationFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createContinuousScreeningConfigSchema)
  .handler(async ({ context, data }) => {
    try {
      const { inboxName, ...payload } = data;

      let inboxId: string;
      if (payload.inboxId === null) {
        if (!inboxName) {
          throw new Error('Inbox name is required when no inbox is selected');
        }
        const newInbox = await createInbox(context.api, { name: inboxName });
        inboxId = newInbox.id;
      } else {
        inboxId = payload.inboxId;
      }

      await createConfiguration(context.api, {
        ...payload,
        inboxId,
        datasets: sanitizeTruthyDatasets(payload.datasets),
      });

      throw redirect({ to: '/continuous-screening/configurations' });
    } catch (error) {
      if (error instanceof Response && error.status >= 300 && error.status < 400) throw error;
      throw new Error('Failed to create configuration');
    }
  });

export const markPendingMatchesAsNoHitFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(markPendingMatchesAsNoHitPayloadSchema)
  .handler(async ({ context, data }) => {
    const { api, user, entitlements } = context;
    if (!hasContinuousScreeningEntitlement(entitlements) || !user.actorIdentity.userId)
      throw redirect({ to: '/cases' });
    return markPendingMatchesAsNoHit(api, user.actorIdentity.userId, data);
  });

export const loadMoreContinuousScreeningMatchesFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ screeningId: z.string() }))
  .handler(async ({ context, data }) => {
    try {
      await context.api.loadMoreContinuousScreeningMatches(data.screeningId);
    } catch {
      throw new Error('Failed to load more matches');
    }
  });

export const reviewContinuousScreeningMatchFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(reviewMatchPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await updateContinuousScreeningMatchStatus(context.api, data);
    } catch {
      throw new Error('Failed to review match');
    }
  });

export const updateContinuousScreeningConfigurationFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createContinuousScreeningConfigSchema.and(z.object({ configStableId: z.string() })))
  .handler(async ({ context, data }) => {
    const { inboxName, configStableId, ...payload } = data;

    let inboxId: string;
    if (payload.inboxId === null) {
      if (!inboxName) {
        throw new Error('Inbox name is required when no inbox is selected');
      }
      const newInbox = await createInbox(context.api, { name: inboxName });
      inboxId = newInbox.id;
    } else {
      inboxId = payload.inboxId;
    }

    try {
      await updateConfiguration(context.api, configStableId, {
        ...payload,
        inboxId,
        datasets: sanitizeTruthyDatasets(payload.datasets),
      });
    } catch (error) {
      const message = marbleApiErrorMessage(error);
      if (message) return { error: message };
      throw error;
    }
  });
