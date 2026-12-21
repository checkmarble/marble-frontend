/**
 * Real backend payloads, typed once for the tests. A JSON import widens string unions to `string`, so each payload is
 * asserted to its DTO here rather than at every use.
 */
import {
  type SarCandidateDto,
  type SarDeclarationDto,
  type SarFactSchemaDto,
  type SarFormatSettingsDto,
  type SarJobDto,
  type SarSelectedObjectDto,
  type SarSpecDto,
} from 'marble-api';
import candidates from './candidates.json';
import declarationDraft from './declaration.draft.json';
import declarationFresh from './declaration.fresh.json';
import declarationGenerating from './declaration.generating.json';
import factSchemaTracfin from './fact-schema.tracfin.json';
import jobFailed from './job.failed.json';
import jobRunning from './job.running.json';
import jobStarted from './job.started.json';
import selection from './selection.json';
import settingsComplete from './settings.complete.json';
import settingsIncomplete from './settings.incomplete.json';
import specTracfin from './spec.tracfin.json';

export const candidatesDto = candidates as SarCandidateDto[];
export const draftDto = declarationDraft as SarDeclarationDto;
export const freshDto = declarationFresh as SarDeclarationDto;
export const generatingDto = declarationGenerating as SarDeclarationDto;
/** `core.BuildSchema` output for TRACFIN 1.4.0, as `GET /sar-formats/{format_key}/fact-schema` serves it. */
export const factSchemaDto = factSchemaTracfin as SarFactSchemaDto;
export const jobFailedDto = jobFailed as SarJobDto;
export const jobRunningDto = jobRunning as SarJobDto;
export const jobStartedDto = jobStarted as SarJobDto;
export const selectionDto = selection as SarSelectedObjectDto[];
export const settingsCompleteDto = settingsComplete as SarFormatSettingsDto;
export const settingsIncompleteDto = settingsIncomplete as SarFormatSettingsDto;
export const specDto = specTracfin as SarSpecDto;
