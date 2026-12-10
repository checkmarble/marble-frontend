import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import {
  addSarItem,
  answerSarQuestion,
  chooseSarQuestionOption,
  createSar,
  createSarExport,
  dismissSarQuestion,
  generateSar,
  getSar,
  getSarExportContent,
  getSarFormatParameters,
  getSarInputMappings,
  getSarJob,
  getSarSchema,
  getSarSelection,
  listCaseSars,
  listSarCandidates,
  listSarExports,
  listSarFormats,
  listSarQuestions,
  markSarReviewed,
  navigateSar,
  putSarFormatParameters,
  removeSarItem,
  resumeSarJob,
  startSarReviewCheck,
  updateSarFields,
  updateSarInputText,
  updateSarSelection,
  withSarRefusal,
} from '@app-builder/server/sar';
import { hasSarGenerationEntitlement } from '@app-builder/services/entitlements';
import { canEditSarSettings } from '@app-builder/services/navigation-access';
import { redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod/v4';

function assertSarAvailable(entitlements: Parameters<typeof hasSarGenerationEntitlement>[0]) {
  if (!hasSarGenerationEntitlement(entitlements)) throw redirect({ to: '/app-router' });
}

const objectRefSchema = z.object({ table: z.string().min(1), objectId: z.string().min(1) });

const sarPathSchema = z.string().min(1).max(500);
const sarWriteSchema = z.object({ sarId: z.uuid(), version: z.number().int().min(1) });

export const listSarFormatsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    assertSarAvailable(context.entitlements);
    return listSarFormats(context.api);
  });

export const getSarSchemaFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ formatKey: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarSchema(context.api, data.formatKey);
  });

export const getSarInputMappingsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ formatKey: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarInputMappings(context.api, data.formatKey);
  });

export const getSarFormatParametersFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ family: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarFormatParameters(context.api, data.family);
  });

export const putSarFormatParametersFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ family: z.string().min(1), values: z.record(z.string(), z.string()) }))
  .handler(async ({ context, data }) => {
    if (!canEditSarSettings(context.user, context.entitlements)) throw redirect({ to: '/app-router' });
    return withSarRefusal(async () => ({
      formatParameters: await putSarFormatParameters(context.api, data.family, data.values),
    }));
  });

export const listCaseSarsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ caseId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return listCaseSars(context.api, data.caseId);
  });

export const createSarFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ caseId: z.uuid(), formatKey: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return createSar(context.api, data.caseId, data.formatKey);
  });

export const getSarFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSar(context.api, data.sarId);
  });

export const updateSarInputTextFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    z.object({
      sarId: z.uuid(),
      version: z.number().int().min(1),
      inputText: z.string(),
      extraInfo: z.string().max(10000),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await updateSarInputText(context.api, data) }));
  });

export const listSarCandidatesFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return listSarCandidates(context.api, data.sarId);
  });

export const navigateSarFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(objectRefSchema.extend({ sarId: z.uuid(), link: z.string().min(1), cursor: z.string().optional() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    const { sarId, ...query } = data;
    return navigateSar(context.api, sarId, query);
  });

export const getSarSelectionFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarSelection(context.api, data.sarId);
  });

export const updateSarSelectionFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    z.object({
      sarId: z.uuid(),
      version: z.number().int().min(1),
      add: z
        .array(
          objectRefSchema.extend({
            reachedFrom: objectRefSchema.extend({ link: z.string().min(1) }).optional(),
          }),
        )
        .max(200),
      remove: z.array(objectRefSchema).max(200),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await updateSarSelection(context.api, data) }));
  });

export const generateSarFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ job: await generateSar(context.api, data.sarId) }));
  });

export const getSarJobFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ jobId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarJob(context.api, data.jobId);
  });

export const resumeSarJobFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ jobId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ job: await resumeSarJob(context.api, data.jobId) }));
  });

export const updateSarFieldsFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    sarWriteSchema.extend({
      fields: z
        .array(z.object({ path: sarPathSchema, value: z.string().max(10000) }))
        .min(1)
        .max(500),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await updateSarFields(context.api, data) }));
  });

export const markSarReviewedFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarWriteSchema.extend({ paths: z.array(sarPathSchema).min(1).max(500) }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await markSarReviewed(context.api, data) }));
  });

export const addSarItemFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarWriteSchema.extend({ container: sarPathSchema }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await addSarItem(context.api, data) }));
  });

export const removeSarItemFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarWriteSchema.extend({ item: sarPathSchema }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await removeSarItem(context.api, data) }));
  });

export const listSarQuestionsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return listSarQuestions(context.api, data.sarId);
  });

export const chooseSarQuestionOptionFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    sarWriteSchema.omit({ sarId: true }).extend({ questionId: z.uuid(), optionIndex: z.number().int().min(0) }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await chooseSarQuestionOption(context.api, data) }));
  });

export const answerSarQuestionFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    sarWriteSchema.omit({ sarId: true }).extend({
      questionId: z.uuid(),
      value: z.string().min(1).max(10000),
      path: sarPathSchema.optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await answerSarQuestion(context.api, data) }));
  });

export const dismissSarQuestionFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ questionId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => {
      await dismissSarQuestion(context.api, data.questionId);
      return { dismissed: true as const };
    });
  });

export const startSarReviewCheckFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ job: await startSarReviewCheck(context.api, data.sarId) }));
  });

export const listSarExportsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return listSarExports(context.api, data.sarId);
  });

export const createSarExportFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarWriteSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ export: await createSarExport(context.api, data) }));
  });

export const getSarExportContentFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid(), exportId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarExportContent(context.api, data.sarId, data.exportId);
  });
