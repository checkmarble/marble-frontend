import { exhaustiveUnionList } from '@app-builder/utils/types';
import {
  type SarDeclarationDocumentDto,
  type SarDocumentConstraintsDto,
  type SarDocumentDeliveryModeDto,
  type SarDocumentIdentityDetailsDto,
  type SarDocumentsResponseDto,
  type SarExportArtifactDto,
  type SarExportDocumentDto,
  type SarFactCodeListDto,
} from 'marble-api';

export type SarDocumentDeliveryMode = SarDocumentDeliveryModeDto;
export const SAR_DOCUMENT_DELIVERY_MODES = exhaustiveUnionList<SarDocumentDeliveryMode>()([
  'embedded_xml',
  'zip_package',
  'listed_only',
]);

export type SarDocumentSource = SarDeclarationDocumentDto['source'];

export type SarDocumentIdentityDetails = {
  documentNumber: string;
  issuingAuthority: string;
  issuingCountry: string;
  issueDate: string;
  expiryDate: string;
};

type SarDocumentTypeCodeList = {
  name: string;
  codes: { code: string; label: string }[];
};

export type SarDocumentConstraints = {
  maxCount: number | null;
  maxFileSizeBytes: number | null;
  maxTotalSizeBytes: number | null;
  allowedMimeTypes: string[];
  labelMaxLength: number | null;
  typeCodeList: SarDocumentTypeCodeList | null;
  identityTypeCodes: string[];
};

export type SarDeclarationDocument = {
  caseFileId: string;
  fileName: string;
  mimeType: string;
  size: number | null;
  source: SarDocumentSource;
  sourceLabel: string | null;
  createdAt: string;
  selected: boolean;
  deliveryMode: SarDocumentDeliveryMode | null;
  attachmentType: string | null;
  label: string | null;
  identityDetails: SarDocumentIdentityDetails | null;
};

export type SarDocumentsState = {
  version: number;
  frozen: boolean;
  deliveryModes: SarDocumentDeliveryMode[];
  constraints: SarDocumentConstraints;
  documents: SarDeclarationDocument[];
  exportInvalidated: boolean;
};

export type SarDocumentUpdate = {
  caseFileId: string;
  selected: boolean;
  deliveryMode?: SarDocumentDeliveryMode | null;
  attachmentType?: string | null;
  label?: string | null;
  identityDetails?: SarDocumentIdentityDetails | null;
};

export type SarExportDocument = {
  caseFileId: string;
  fileName: string;
  mimeType: string;
  size: number | null;
  attachmentType: string | null;
  label: string | null;
  deliveryMode: SarDocumentDeliveryMode | null;
};

export type SarExportArtifact = {
  kind: SarExportArtifactDto['kind'];
  fileName: string;
  size: number | null;
  downloadPath: string | null;
};

export const SAR_CASE_DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;

function adaptIdentityDetails(
  dto: SarDocumentIdentityDetailsDto | null | undefined,
): SarDocumentIdentityDetails | null {
  if (!dto) return null;
  return {
    documentNumber: dto.document_number ?? '',
    issuingAuthority: dto.issuing_authority ?? '',
    issuingCountry: dto.issuing_country ?? '',
    issueDate: dto.issue_date ?? '',
    expiryDate: dto.expiry_date ?? '',
  };
}

function adaptTypeCodeList(dto: SarFactCodeListDto | null | undefined): SarDocumentTypeCodeList | null {
  if (!dto) return null;
  return {
    name: dto.name,
    codes: dto.codes.map((c) => ({ code: c.code, label: c.label })),
  };
}

function adaptDocumentConstraints(dto: SarDocumentConstraintsDto | undefined): SarDocumentConstraints {
  return {
    maxCount: dto?.max_count ?? null,
    maxFileSizeBytes: dto?.max_file_size_bytes ?? null,
    maxTotalSizeBytes: dto?.max_total_size_bytes ?? null,
    allowedMimeTypes: dto?.allowed_mime_types ?? [],
    labelMaxLength: dto?.label_max_length ?? null,
    typeCodeList: adaptTypeCodeList(dto?.type_code_list),
    identityTypeCodes: dto?.identity_type_codes ?? [],
  };
}

function adaptSarDeclarationDocument(dto: SarDeclarationDocumentDto): SarDeclarationDocument {
  return {
    caseFileId: dto.case_file_id,
    fileName: dto.file_name,
    mimeType: dto.mime_type,
    size: dto.size ?? null,
    source: dto.source,
    sourceLabel: dto.source_label ?? null,
    createdAt: dto.created_at,
    selected: dto.selected,
    deliveryMode: dto.delivery_mode ?? null,
    attachmentType: dto.attachment_type ?? null,
    label: dto.label ?? null,
    identityDetails: adaptIdentityDetails(dto.identity_details),
  };
}

export function adaptSarDocuments(dto: SarDocumentsResponseDto): SarDocumentsState {
  return {
    version: dto.version,
    frozen: dto.frozen,
    deliveryModes: dto.delivery_modes.filter((mode): mode is SarDocumentDeliveryMode =>
      SAR_DOCUMENT_DELIVERY_MODES.includes(mode),
    ),
    constraints: adaptDocumentConstraints(dto.constraints),
    documents: dto.documents.map(adaptSarDeclarationDocument),
    exportInvalidated: dto.export_invalidated ?? false,
  };
}

export function adaptSarExportDocument(dto: SarExportDocumentDto): SarExportDocument {
  return {
    caseFileId: dto.case_file_id,
    fileName: dto.file_name,
    mimeType: dto.mime_type,
    size: dto.size ?? null,
    attachmentType: dto.attachment_type ?? null,
    label: dto.label ?? null,
    deliveryMode: dto.delivery_mode ?? null,
  };
}

export function adaptSarExportArtifact(dto: SarExportArtifactDto): SarExportArtifact {
  return {
    kind: dto.kind,
    fileName: dto.file_name,
    size: dto.size ?? null,
    downloadPath: dto.download_path ?? null,
  };
}

export function sarDocumentRequiresIdentity(
  attachmentType: string | null,
  constraints: Pick<SarDocumentConstraints, 'identityTypeCodes'>,
): boolean {
  return attachmentType !== null && constraints.identityTypeCodes.includes(attachmentType);
}

function hasCompleteIdentityDetails(details: SarDocumentIdentityDetails | null): boolean {
  return Boolean(details && details.documentNumber.trim() !== '');
}

export type SarDocumentSelectBlockReason = 'max_count' | 'file_too_large' | 'unsupported_mime_type' | 'max_total_size';

export function sarDocumentsLimitState(
  documents: readonly SarDeclarationDocument[],
  constraints: SarDocumentConstraints,
) {
  const selected = documents.filter((doc) => doc.selected);
  const linkedCount = selected.length;
  const totalSizeBytes = selected.reduce((sum, doc) => sum + (doc.size ?? 0), 0);
  const countExceeded = constraints.maxCount !== null && linkedCount > constraints.maxCount;
  const totalSizeExceeded = constraints.maxTotalSizeBytes !== null && totalSizeBytes > constraints.maxTotalSizeBytes;
  const atMaxCount = constraints.maxCount !== null && linkedCount >= constraints.maxCount;
  return { linkedCount, totalSizeBytes, countExceeded, totalSizeExceeded, atMaxCount };
}

function documentFileConstraintIssues(
  doc: Pick<SarDeclarationDocument, 'mimeType' | 'size'>,
  constraints: Pick<SarDocumentConstraints, 'allowedMimeTypes' | 'maxFileSizeBytes'>,
): ('unsupported_mime_type' | 'file_too_large')[] {
  const issues: ('unsupported_mime_type' | 'file_too_large')[] = [];
  if (constraints.allowedMimeTypes.length > 0 && !constraints.allowedMimeTypes.includes(doc.mimeType)) {
    issues.push('unsupported_mime_type');
  }
  if (constraints.maxFileSizeBytes !== null && doc.size !== null && doc.size > constraints.maxFileSizeBytes) {
    issues.push('file_too_large');
  }
  return issues;
}

export function sarDocumentSelectBlocker(
  doc: SarDeclarationDocument,
  documents: readonly SarDeclarationDocument[],
  constraints: SarDocumentConstraints,
): SarDocumentSelectBlockReason | null {
  if (doc.selected) return null;
  const fileIssue = documentFileConstraintIssues(doc, constraints)[0];
  if (fileIssue) return fileIssue;
  const { linkedCount, totalSizeBytes } = sarDocumentsLimitState(documents, constraints);
  if (constraints.maxCount !== null && linkedCount >= constraints.maxCount) {
    return 'max_count';
  }
  if (
    constraints.maxTotalSizeBytes !== null &&
    doc.size !== null &&
    totalSizeBytes + doc.size > constraints.maxTotalSizeBytes
  ) {
    return 'max_total_size';
  }
  return null;
}

export type SarDocumentIssue =
  | 'label_too_long'
  | 'missing_identity_details'
  | 'file_too_large'
  | 'unsupported_mime_type';

export function sarDocumentIssues(
  doc: SarDeclarationDocument,
  constraints: SarDocumentConstraints,
): SarDocumentIssue[] {
  if (!doc.selected) return [];
  const issues: SarDocumentIssue[] = documentFileConstraintIssues(doc, constraints);
  if (constraints.labelMaxLength !== null && (doc.label?.length ?? 0) > constraints.labelMaxLength) {
    issues.push('label_too_long');
  }
  if (
    sarDocumentRequiresIdentity(doc.attachmentType, constraints) &&
    !hasCompleteIdentityDetails(doc.identityDetails)
  ) {
    issues.push('missing_identity_details');
  }
  return issues;
}

export function formatDocumentSize(bytes: number | null): string | null {
  if (bytes === null) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
