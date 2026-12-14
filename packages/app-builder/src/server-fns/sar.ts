import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { SAR_ACKNOWLEDGMENT_MAX_BYTES } from '@app-builder/models/sar';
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
  getSarExportSnapshot,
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
  listSarTransitions,
  markSarReviewed,
  navigateSar,
  putSarFormatParameters,
  removeSarItem,
  resumeSarJob,
  startSarReviewCheck,
  transitionSar,
  updateSarFields,
  updateSarInputText,
  updateSarSelection,
  uploadSarAcknowledgment,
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
  .validator(z.object({ formatKey: z.string().min(1), source: z.enum(['spec', 'facts']).optional() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarSchema(context.api, data.formatKey, data.source);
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
    // A case keeps at most one current SAR: the backend refuses a second one with `sar_current_exists`.
    return withSarRefusal(() => createSar(context.api, data.caseId, data.formatKey));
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

// SAR life cycle (MAR-2545, proposed). The UI calls these only behind their capability switches.

export const listSarTransitionsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return listSarTransitions(context.api, data.sarId);
  });

const sarNoteSchema = z.string().trim().max(2000);

const sarTransitionSchema = z.discriminatedUnion('action', [
  sarWriteSchema.extend({ action: z.literal('send_for_review'), note: sarNoteSchema.optional() }),
  sarWriteSchema.extend({ action: z.literal('recall') }),
  sarWriteSchema.extend({ action: z.literal('send_back'), comment: sarNoteSchema.min(1) }),
  sarWriteSchema.extend({ action: z.literal('cancel'), reason: sarNoteSchema.min(1) }),
  sarWriteSchema.extend({
    action: z.literal('file'),
    exportId: z.uuid(),
    receiptReference: z.string().trim().min(1).max(200),
    filedAt: z.iso.date(),
    acknowledgmentId: z.uuid(),
  }),
]);

export const transitionSarFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarTransitionSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await transitionSar(context.api, data) }));
  });

export const uploadSarAcknowledgmentFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error('Expected FormData');
    const sarId = z.uuid().parse(data.get('sarId'));
    const file = data.get('file');
    if (!(file instanceof Blob) || file.size === 0 || file.size > SAR_ACKNOWLEDGMENT_MAX_BYTES) {
      throw new Error('Expected an acknowledgment file');
    }
    return { sarId, file };
  })
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({
      acknowledgment: await uploadSarAcknowledgment(context.api, data.sarId, data.file),
    }));
  });

export const getSarExportSnapshotFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ sarId: z.uuid(), exportId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarExportSnapshot(context.api, data.sarId, data.exportId);
  });
