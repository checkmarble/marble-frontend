import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { isHttpError } from '@app-builder/models/http-errors';
import {
  adaptSar,
  adaptSarCandidate,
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
import { type SarErrorDto } from 'marble-api';

function sarRefusalOf(error: unknown): SarRefusal | null {
  if (!isHttpError(error) || typeof error.data !== 'object' || error.data === null) return null;
  const data = error.data as Partial<SarErrorDto>;
  return typeof data.error_code === 'string' && typeof data.message === 'string'
    ? adaptSarRefusal(data as SarErrorDto)
    : null;
}

export async function withSarRefusal<T>(write: () => Promise<T>): Promise<T | SarRefusal> {
  try {
    return await write();
  } catch (error) {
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

export async function getSarInputMappings(api: MarbleCoreApi, formatKey: string): Promise<SarInputMappings> {
  const [mappings, schema] = await Promise.all([api.getSarDataModelMappings(), api.getSarFactSchema(formatKey)]);
  return adaptSarInputMappings(mappings, schema);
}
