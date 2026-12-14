import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { isHttpError } from '@app-builder/models/http-errors';
import {
  adaptSar,
  adaptSarCandidate,
  adaptSarExport,
  adaptSarFormat,
  adaptSarFormatParameters,
  adaptSarInputMappings,
  adaptSarJob,
  adaptSarNavigatePage,
  adaptSarQuestion,
  adaptSarRefusal,
  adaptSarSelectedObject,
  adaptSarSummary,
  type Sar,
  type SarCandidate,
  type SarExport,
  type SarFormat,
  type SarFormatParameters,
  type SarInputMappings,
  type SarJob,
  type SarNavigatePage,
  type SarQuestion,
  type SarRefusal,
  type SarSelectedObject,
  type SarSelectionChange,
  type SarSummary,
} from '@app-builder/models/sar';
import { adaptSarSchema, type SarSchema } from '@app-builder/models/sar-schema';
import { getServerEnv } from '@app-builder/utils/environment';
import { isRedirect } from '@tanstack/react-router';
import { createFetchWithAuthMiddleware, type TokenService } from 'marble-api';
import { z } from 'zod/v4';

const refusalSchema = z.object({
  error_code: z.string(),
  message: z.string(),
  details: z
    .object({
      issues: z
        .array(
          z.object({
            path: z.string(),
            code: z.string(),
            message: z.string(),
            severity: z.enum(['blocking', 'warning']),
            params: z.record(z.string(), z.string()).optional(),
          }),
        )
        .optional(),
    })
    .nullish(),
});

function sarRefusalOf(error: unknown): SarRefusal | null {
  if (!isHttpError(error)) return null;
  const result = refusalSchema.safeParse(error.data);
  if (!result.success) return null;
  return adaptSarRefusal({ ...result.data, details: result.data.details ?? undefined });
}

export async function withSarRefusal<T>(write: () => Promise<T>): Promise<T | SarRefusal> {
  try {
    return await write();
  } catch (error) {
    if (isRedirect(error)) throw error;
    const refusal = sarRefusalOf(error);
    if (refusal) return refusal;
    throw error;
  }
}

export async function listSarFormats(api: MarbleCoreApi): Promise<SarFormat[]> {
  return (await api.listSarFormats()).map(adaptSarFormat);
}

export async function getSarSchema(api: MarbleCoreApi, formatKey: string): Promise<SarSchema> {
  return adaptSarSchema(await api.getSarFormatSpec(formatKey));
}

export async function getSarFormatParameters(api: MarbleCoreApi, family: string): Promise<SarFormatParameters> {
  return adaptSarFormatParameters(await api.getSarFormatSettings(family));
}

export async function putSarFormatParameters(
  api: MarbleCoreApi,
  family: string,
  values: Record<string, string>,
): Promise<SarFormatParameters> {
  return adaptSarFormatParameters(await api.putSarFormatSettings(family, { values }));
}

export async function listCaseSars(api: MarbleCoreApi, caseId: string): Promise<SarSummary[]> {
  return (await api.listSarDeclarations(caseId)).map(adaptSarSummary);
}

export async function createSar(api: MarbleCoreApi, caseId: string, formatKey: string): Promise<Sar> {
  return adaptSar(await api.createSarDeclaration(caseId, { format_key: formatKey }));
}

export async function getSar(api: MarbleCoreApi, sarId: string): Promise<Sar> {
  return adaptSar(await api.getSarDeclaration(sarId));
}

export async function updateSarInputText(
  api: MarbleCoreApi,
  { sarId, version, inputText, extraInfo }: { sarId: string; version: number; inputText: string; extraInfo: string },
): Promise<Sar> {
  return adaptSar(await api.updateSarAnalysis(sarId, { version, analysis: inputText, extra_info: extraInfo }));
}

export async function listSarCandidates(api: MarbleCoreApi, sarId: string): Promise<SarCandidate[]> {
  return (await api.listSarCandidates(sarId)).map(adaptSarCandidate);
}

export async function navigateSar(
  api: MarbleCoreApi,
  sarId: string,
  query: { table: string; objectId: string; link: string; cursor?: string },
): Promise<SarNavigatePage> {
  const page = await api.navigateSar(sarId, query.table, query.objectId, query.link, { cursor: query.cursor });
  return adaptSarNavigatePage(page);
}

export async function getSarSelection(api: MarbleCoreApi, sarId: string): Promise<SarSelectedObject[]> {
  return (await api.getSarSelection(sarId)).map(adaptSarSelectedObject);
}

export async function updateSarSelection(
  api: MarbleCoreApi,
  { sarId, version, add, remove }: SarSelectionChange & { sarId: string; version: number },
): Promise<Sar> {
  const dto = await api.updateSarSelection(sarId, {
    version,
    add: add.map((a) => ({
      table: a.table,
      object_id: a.objectId,
      reached_from: a.reachedFrom
        ? { table: a.reachedFrom.table, object_id: a.reachedFrom.objectId, link: a.reachedFrom.link }
        : undefined,
    })),
    remove: remove.map((r) => ({ table: r.table, object_id: r.objectId })),
  });
  return adaptSar(dto);
}

export async function generateSar(api: MarbleCoreApi, sarId: string): Promise<SarJob> {
  return adaptSarJob(await api.generateSar(sarId));
}

export async function getSarJob(api: MarbleCoreApi, jobId: string): Promise<SarJob> {
  return adaptSarJob(await api.getSarJob(jobId));
}

export async function resumeSarJob(api: MarbleCoreApi, jobId: string): Promise<SarJob> {
  return adaptSarJob(await api.resumeSarJob(jobId));
}

export type SarFieldWrite = { path: string; value: string };

export async function updateSarFields(
  api: MarbleCoreApi,
  { sarId, version, fields }: { sarId: string; version: number; fields: SarFieldWrite[] },
): Promise<Sar> {
  return adaptSar(await api.updateSarFields(sarId, { version, fields }));
}

export async function markSarReviewed(
  api: MarbleCoreApi,
  { sarId, version, paths }: { sarId: string; version: number; paths: string[] },
): Promise<Sar> {
  return adaptSar(await api.markSarReviewed(sarId, { version, paths }));
}

export async function addSarItem(
  api: MarbleCoreApi,
  { sarId, version, container }: { sarId: string; version: number; container: string },
): Promise<Sar> {
  return adaptSar((await api.addSarItem(sarId, { version, container })).state);
}

export async function removeSarItem(
  api: MarbleCoreApi,
  { sarId, version, item }: { sarId: string; version: number; item: string },
): Promise<Sar> {
  return adaptSar(await api.removeSarItem(sarId, { version, item }));
}

export async function listSarQuestions(api: MarbleCoreApi, sarId: string): Promise<SarQuestion[]> {
  return (await api.listSarQuestions(sarId)).map(adaptSarQuestion);
}

export async function chooseSarQuestionOption(
  api: MarbleCoreApi,
  { questionId, version, optionIndex }: { questionId: string; version: number; optionIndex: number },
): Promise<Sar> {
  return adaptSar(await api.chooseSarQuestionOption(questionId, { version, option_index: optionIndex }));
}

export async function answerSarQuestion(
  api: MarbleCoreApi,
  { questionId, version, value, path }: { questionId: string; version: number; value: string; path?: string },
): Promise<Sar> {
  return adaptSar(await api.answerSarQuestion(questionId, { version, value, ...(path ? { path } : {}) }));
}

export async function dismissSarQuestion(api: MarbleCoreApi, questionId: string): Promise<void> {
  await api.dismissSarQuestion(questionId);
}

export async function startSarReviewCheck(api: MarbleCoreApi, sarId: string): Promise<SarJob> {
  return adaptSarJob(await api.startSarReviewCheck(sarId));
}

export async function listSarExports(api: MarbleCoreApi, sarId: string): Promise<SarExport[]> {
  return (await api.listSarExports(sarId)).map(adaptSarExport);
}

export async function createSarExport(
  api: MarbleCoreApi,
  { sarId, version }: { sarId: string; version: number },
): Promise<SarExport> {
  return adaptSarExport(await api.createSarExport(sarId, { version }));
}

export async function getSarExportContent(api: MarbleCoreApi, sarId: string, exportId: string): Promise<string> {
  // No request options: the bound client appends its authenticated fetch as the last argument.
  const content: string | Blob = await api.downloadSarExport(sarId, exportId);
  return typeof content === 'string' ? content : content.text();
}

export async function proxySarExportDownload({
  request,
  tokenService,
  sarId,
  exportId,
}: {
  request: Request;
  tokenService: TokenService<string>;
  sarId: string;
  exportId: string;
}): Promise<Response> {
  const authFetch = createFetchWithAuthMiddleware({
    request,
    tokenService,
    getAuthorizationHeader: (token) => ({ name: 'Authorization', value: `Bearer ${token}` }),
  });
  const url = `${getServerEnv('MARBLE_API_URL')}/sar-declarations/${encodeURIComponent(sarId)}/exports/${encodeURIComponent(exportId)}/download`;
  const upstream = await authFetch(url, { headers: { Accept: 'application/xml' } });
  if (!upstream.ok) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' },
    });
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') ?? 'application/xml',
      'Content-Disposition':
        upstream.headers.get('Content-Disposition') ?? `attachment; filename="sar-export-${exportId}.xml"`,
    },
  });
}

export async function getSarInputMappings(api: MarbleCoreApi, formatKey: string): Promise<SarInputMappings> {
  const [mappings, schema] = await Promise.all([api.getSarDataModelMappings(), api.getSarFactSchema(formatKey)]);
  return adaptSarInputMappings(mappings, schema);
}
