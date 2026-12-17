import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { SAR_ACKNOWLEDGMENT_MAX_BYTES } from '@app-builder/models/sar';
import { SAR_CASE_DOCUMENT_MAX_BYTES } from '@app-builder/models/sar-documents';
import {
  addSarItem,
  answerSarQuestion,
  cancelSarJob,
  chooseSarQuestionOption,
  createSar,
  createSarExport,
  decideSarMessageAction,
  dismissSarQuestion,
  generateSar,
  generateSarAnalysis,
  getSar,
  getSarExportContent,
  getSarExportSnapshot,
  getSarFormatParameters,
  getSarInputMappings,
  getSarJob,
  getSarSchema,
  getSarSelection,
  ignoreSarIssues,
  listCaseSars,
  listSarAuditTrail,
  listSarCandidates,
  listSarDocuments,
  listSarExports,
  listSarFormats,
  listSarMessages,
  listSarQuestions,
  listSarTransitions,
  markSarReviewed,
  navigateSar,
  postSarMessage,
  putSarConfidenceRating,
  putSarFormatParameters,
  removeSarItem,
  resumeSarJob,
  rewriteSarStructuredContextSection,
  startSarPrefill,
  startSarReviewCheck,
  transitionSar,
  undoSarQuestion,
  updateSarDocuments,
  updateSarFields,
  updateSarInputText,
  updateSarSelection,
  updateSarStructuredContext,
  updateSarSuggestions,
  uploadSarAcknowledgment,
  uploadSarCaseDocument,
  withSarRefusal,
} from '@app-builder/server/sar';
import { hasSarGenerationEntitlement } from '@app-builder/services/entitlements';
import { canEditSarSettings } from '@app-builder/services/navigation-access';
import { redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod/v4';

function assertSarAvailable(entitlements: Parameters<typeof hasSarGenerationEntitlement>[0]) {
  if (!hasSarGenerationEntitlement(entitlements)) throw redirect({ to: '/app-router' });
}

const objectRefSchema = z.object({ table: z.string().min(1), objectId: z.string().min(1) });

const sarPathSchema = z.string().min(1).max(500);
const sarIdSchema = z.object({ sarId: z.uuid() });
const jobIdSchema = z.object({ jobId: z.uuid() });
const sarExportRefSchema = sarIdSchema.extend({ exportId: z.uuid() });
const sarWriteSchema = sarIdSchema.extend({ version: z.number().int().min(1) });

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
  .validator(z.object({ caseId: z.uuid(), formatKey: z.string().min(1), complementOf: z.uuid().optional() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    // A case keeps at most one current SAR: the backend refuses a second one with `sar_current_exists`.
    return withSarRefusal(() => createSar(context.api, data.caseId, data.formatKey, data.complementOf));
  });

export const getSarFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(sarIdSchema)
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
  .validator(sarIdSchema)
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
  .validator(sarIdSchema)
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
  .validator(sarIdSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ job: await generateSar(context.api, data.sarId) }));
  });

export const generateSarAnalysisFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarIdSchema.extend({ overwrite: z.boolean() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ job: await generateSarAnalysis(context.api, data) }));
  });

export const getSarJobFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(jobIdSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarJob(context.api, data.jobId);
  });

export const resumeSarJobFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(jobIdSchema)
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
  .validator(sarIdSchema)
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
  .validator(z.object({ questionId: z.uuid(), reason: z.string().trim().min(1).max(2000).optional() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => {
      await dismissSarQuestion(context.api, data.questionId, data.reason);
      return { dismissed: true as const };
    });
  });

export const startSarReviewCheckFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarIdSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ job: await startSarReviewCheck(context.api, data.sarId) }));
  });

export const listSarExportsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(sarIdSchema)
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
  .validator(sarExportRefSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarExportContent(context.api, data.sarId, data.exportId);
  });

// SAR life cycle (MAR-2545, proposed). The UI calls these only behind their capability switches.

export const listSarTransitionsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(sarIdSchema)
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
  .validator(sarExportRefSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return getSarExportSnapshot(context.api, data.sarId, data.exportId);
  });

const sarDocumentIdentitySchema = z.object({
  documentNumber: z.string().max(100),
  issuingAuthority: z.string().max(200),
  issuingCountry: z.string().max(100),
  issueDate: z.string().max(20),
  expiryDate: z.string().max(20),
});

const sarDocumentUpdateSchema = z.object({
  caseFileId: z.uuid(),
  selected: z.boolean(),
  deliveryMode: z.enum(['embedded_xml', 'zip_package', 'listed_only']).nullable().optional(),
  attachmentType: z.string().max(100).nullable().optional(),
  label: z.string().max(200).nullable().optional(),
  identityDetails: sarDocumentIdentitySchema.nullable().optional(),
});

export const listSarDocumentsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(sarIdSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return listSarDocuments(context.api, data.sarId);
  });

export const updateSarDocumentsFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarWriteSchema.extend({ updates: z.array(sarDocumentUpdateSchema).min(1).max(100) }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(() => updateSarDocuments(context.api, data));
  });

export const uploadSarCaseDocumentFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error('Expected FormData');
    const caseId = z.uuid().parse(data.get('caseId'));
    const file = data.get('file');
    if (!(file instanceof Blob) || file.size === 0 || file.size > SAR_CASE_DOCUMENT_MAX_BYTES) {
      throw new Error('Expected a case document file');
    }
    const rawName = data.get('fileName');
    const fileName =
      typeof rawName === 'string' && rawName.trim()
        ? rawName.trim()
        : file instanceof File && file.name
          ? file.name
          : 'document';
    return { caseId, file, fileName };
  })
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return uploadSarCaseDocument({
      api: context.api,
      request: getRequest(),
      tokenService: context.tokenService,
      caseId: data.caseId,
      file: data.file,
      fileName: data.fileName,
    });
  });

const sarStructuredContextSectionSchema = z.enum(['analysis', 'actions']);

export const updateSarStructuredContextFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    sarWriteSchema.extend({
      section: sarStructuredContextSectionSchema,
      text: z.string().optional(),
      accept: z.boolean().optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await updateSarStructuredContext(context.api, data) }));
  });

export const rewriteSarStructuredContextSectionFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    sarWriteSchema.extend({
      section: sarStructuredContextSectionSchema,
      instructions: z.string().trim().max(2000).optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ proposal: await rewriteSarStructuredContextSection(context.api, data) }));
  });

export const putSarConfidenceRatingFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    z.object({
      sarId: z.uuid(),
      sectionKey: z.string().min(1).max(200),
      rating: z.enum(['high', 'medium', 'low']),
      note: z.string().trim().max(2000).nullable().optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await putSarConfidenceRating(context.api, data) }));
  });

export const startSarPrefillFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarIdSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ job: await startSarPrefill(context.api, data.sarId) }));
  });

export const cancelSarJobFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(jobIdSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ job: await cancelSarJob(context.api, data.jobId) }));
  });

export const updateSarSuggestionsFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    sarWriteSchema.extend({
      updates: z
        .array(objectRefSchema.extend({ state: z.enum(['suggested', 'excluded']) }))
        .min(1)
        .max(100),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await updateSarSuggestions(context.api, data) }));
  });

export const ignoreSarIssuesFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    sarWriteSchema.extend({
      issues: z
        .array(z.object({ path: z.string().max(500), code: z.string().min(1).max(200) }))
        .min(1)
        .max(500),
      ignored: z.boolean(),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ sar: await ignoreSarIssues(context.api, data) }));
  });

export const undoSarQuestionFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarWriteSchema.omit({ sarId: true }).extend({ questionId: z.uuid() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(() => undoSarQuestion(context.api, data));
  });

export const listSarMessagesFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(sarIdSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return listSarMessages(context.api, data.sarId);
  });

export const postSarMessageFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(sarWriteSchema.extend({ text: z.string().trim().min(1).max(4000), path: sarPathSchema.optional() }))
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(async () => ({ messages: await postSarMessage(context.api, data) }));
  });

export const decideSarMessageActionFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(
    sarWriteSchema.extend({
      messageId: z.uuid(),
      actionId: z.string().min(1).max(200),
      decision: z.enum(['accept', 'refuse']),
    }),
  )
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return withSarRefusal(() => decideSarMessageAction(context.api, data));
  });

export const listSarAuditTrailFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(sarIdSchema)
  .handler(async ({ context, data }) => {
    assertSarAvailable(context.entitlements);
    return listSarAuditTrail(context.api, data.sarId);
  });
