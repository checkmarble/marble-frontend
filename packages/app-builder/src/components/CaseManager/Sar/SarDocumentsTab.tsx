import { Callout } from '@app-builder/components/Callout';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarLocked, type Sar } from '@app-builder/models/sar';
import {
  formatDocumentSize,
  SAR_CASE_DOCUMENT_MAX_BYTES,
  SAR_DOCUMENT_DELIVERY_MODES,
  type SarDeclarationDocument,
  type SarDocumentConstraints,
  type SarDocumentDeliveryMode,
  type SarDocumentIdentityDetails,
  type SarDocumentIssue,
  type SarDocumentSelectBlockReason,
  type SarDocumentSource,
  type SarDocumentUpdate,
  sarDocumentIssues,
  sarDocumentRequiresIdentity,
  sarDocumentSelectBlocker,
  sarDocumentsLimitState,
} from '@app-builder/models/sar-documents';
import {
  useSarDocumentsQuery,
  useUpdateSarDocumentsMutation,
  useUploadSarCaseDocumentMutation,
} from '@app-builder/queries/sar/documents';
import { type SarExportResult } from '@app-builder/queries/sar/exports';
import { useSarAction } from '@app-builder/queries/sar/sar-write';
import { useFormatDateTime } from '@app-builder/utils/format';
import { isRedirect } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Checkbox, cn, Input, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarRegenerateExportCallout } from './SarShared';
import { useSarEditGuard } from './useSarEditGuard';

export const sarDeliveryModeLabelKey = {
  embedded_xml: 'sar:documents.delivery.embedded_xml',
  zip_package: 'sar:documents.delivery.zip_package',
  listed_only: 'sar:documents.delivery.listed_only',
} as const satisfies Record<SarDocumentDeliveryMode, ParseKeys<['sar']>>;

const sourceLabelKey = {
  case_file: 'sar:documents.source.case_file',
  comment: 'sar:documents.source.comment',
  screening: 'sar:documents.source.screening',
  uploaded: 'sar:documents.source.uploaded',
} as const satisfies Record<SarDocumentSource, ParseKeys<['sar']>>;

const selectBlockerKey = {
  max_count: 'sar:documents.limits.max_count_reached',
  file_too_large: 'sar:documents.limits.file_too_large',
  unsupported_mime_type: 'sar:documents.limits.unsupported_type',
  max_total_size: 'sar:documents.limits.max_total_size_reached',
} as const satisfies Record<SarDocumentSelectBlockReason, ParseKeys<['sar']>>;

const docIssueKey = {
  label_too_long: 'sar:documents.issues.label_too_long',
  missing_identity_details: 'sar:documents.issues.missing_identity_details',
  file_too_large: 'sar:documents.limits.file_too_large',
  unsupported_mime_type: 'sar:documents.limits.unsupported_type',
} as const satisfies Record<SarDocumentIssue, ParseKeys<['sar']>>;

const EMPTY_IDENTITY: SarDocumentIdentityDetails = {
  documentNumber: '',
  issuingAuthority: '',
  issuingCountry: '',
  issueDate: '',
  expiryDate: '',
};

const IDENTITY_FIELDS: readonly {
  key: keyof SarDocumentIdentityDetails;
  labelKey: ParseKeys<['sar']>;
  required?: boolean;
  type?: 'date';
}[] = [
  { key: 'documentNumber', labelKey: 'sar:documents.facts.document_number', required: true },
  { key: 'issuingAuthority', labelKey: 'sar:documents.facts.issuing_authority' },
  { key: 'issuingCountry', labelKey: 'sar:documents.facts.issuing_country' },
  { key: 'issueDate', labelKey: 'sar:documents.facts.issue_date', type: 'date' },
  { key: 'expiryDate', labelKey: 'sar:documents.facts.expiry_date', type: 'date' },
];

const DOCUMENT_SELECT_CLASS_NAME =
  'border-grey-border bg-surface-card text-grey-primary h-8 rounded-md border px-sm text-small font-medium outline-hidden focus:border-purple-primary disabled:opacity-60';

type PendingLink = { caseFileId: string; fileName: string };

export function SarDocumentsTab({
  sar,
  onExportResult,
}: {
  sar: Sar;
  onExportResult: (result: SarExportResult) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const runAction = useSarAction();
  const docsQuery = useSarDocumentsQuery(sar.id, { enabled: true });
  const updateDocs = useUpdateSarDocumentsMutation(sar);
  const uploadDoc = useUploadSarCaseDocumentMutation(sar);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingLink, setPendingLink] = useState<PendingLink | null>(null);

  if (docsQuery.isPending) return <Spinner className="size-6" />;
  if (docsQuery.isError) return <p className="text-s text-red-primary">{t('common:global_error')}</p>;

  const data = docsQuery.data;
  const readOnly = isSarLocked(sar) || data.frozen;
  const { linkedCount, totalSizeBytes, countExceeded, totalSizeExceeded } = sarDocumentsLimitState(
    data.documents,
    data.constraints,
  );
  const busy = updateDocs.isPending || uploadDoc.isPending;

  async function linkCaseFile(target: PendingLink) {
    setUploadError(null);
    try {
      const updated = await updateDocs.mutateAsync([
        {
          caseFileId: target.caseFileId,
          selected: true,
          ...(data.deliveryModes[0] ? { deliveryMode: data.deliveryModes[0] } : {}),
        },
      ]);
      setPendingLink(updated ? null : target);
    } catch (error) {
      if (isRedirect(error)) throw error;
      setPendingLink(target);
    }
  }

  async function handleFileSelected(file: File | null) {
    if (!file || readOnly || busy) return;
    setUploadError(null);
    const maxBytes = data.constraints.maxFileSizeBytes
      ? Math.min(SAR_CASE_DOCUMENT_MAX_BYTES, data.constraints.maxFileSizeBytes)
      : SAR_CASE_DOCUMENT_MAX_BYTES;
    if (file.size === 0) {
      setUploadError(t('sar:documents.limits.file_empty'));
      return;
    }
    if (file.size > maxBytes) {
      setUploadError(t('sar:documents.limits.file_too_large'));
      return;
    }
    if (
      data.constraints.allowedMimeTypes.length > 0 &&
      file.type &&
      !data.constraints.allowedMimeTypes.includes(file.type)
    ) {
      setUploadError(t('sar:documents.limits.unsupported_type'));
      return;
    }

    let uploaded: PendingLink;
    try {
      uploaded = await uploadDoc.mutateAsync(file);
    } catch (error) {
      if (isRedirect(error)) throw error;
      setUploadError(t('sar:documents.upload_failed'));
      return;
    }
    await linkCaseFile(uploaded);
  }

  async function handleToggle(doc: SarDeclarationDocument) {
    if (readOnly || busy) return;
    await runAction(() =>
      updateDocs.mutateAsync([
        {
          caseFileId: doc.caseFileId,
          selected: !doc.selected,
          ...(!doc.selected && data.deliveryModes[0]
            ? { deliveryMode: doc.deliveryMode ?? data.deliveryModes[0] }
            : {}),
        },
      ]),
    );
  }

  async function handleSaveRow(update: SarDocumentUpdate): Promise<boolean> {
    const updated = await runAction(() => updateDocs.mutateAsync([update]));
    return Boolean(updated);
  }

  const formattedTotalSize = formatDocumentSize(totalSizeBytes);
  const formattedMaxTotal = formatDocumentSize(data.constraints.maxTotalSizeBytes);

  return (
    <div className="flex min-w-0 flex-col gap-md">
      <Card color="grey" className="flex flex-col gap-xs border-none px-md py-sm text-s">
        <p className="text-grey-primary">{t('sar:documents.intro')}</p>
        {data.deliveryModes.length > 0 ? (
          <div className="flex flex-wrap items-center gap-xs text-xs text-grey-secondary">
            <span>{t('sar:documents.supported_delivery_modes')}</span>
            {data.deliveryModes.map((mode) => (
              <Tag key={mode} color="grey" size="small">
                {t(sarDeliveryModeLabelKey[mode])}
              </Tag>
            ))}
          </div>
        ) : null}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-sm">
        <div className="flex flex-wrap items-center gap-xs">
          <Tag color={countExceeded ? 'red' : 'grey'} size="small">
            {data.constraints.maxCount !== null
              ? t('sar:documents.linked_count_max', { count: linkedCount, max: data.constraints.maxCount })
              : t('sar:documents.linked_count', { count: linkedCount })}
          </Tag>
          {formattedMaxTotal && formattedTotalSize ? (
            <Tag color={totalSizeExceeded ? 'red' : 'grey'} size="small">
              {t('sar:documents.total_size', { current: formattedTotalSize, max: formattedMaxTotal })}
            </Tag>
          ) : null}
        </div>
        {!readOnly ? (
          <div className="flex items-center gap-sm">
            <input
              data-test="sar-document-file"
              ref={fileInputRef}
              type="file"
              aria-label={t('sar:documents.add_file_input')}
              className="sr-only"
              accept={
                data.constraints.allowedMimeTypes.length > 0 ? data.constraints.allowedMimeTypes.join(',') : undefined
              }
              disabled={busy}
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                event.target.value = '';
                void handleFileSelected(selected);
              }}
            />
            <Button
              size="small"
              variant="primary"
              appearance="stroked"
              disabled={busy}
              aria-busy={uploadDoc.isPending || undefined}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadDoc.isPending ? <Icon icon="spinner" className="size-4 animate-spin" aria-hidden /> : null}
              {t('sar:documents.add')}
            </Button>
          </div>
        ) : null}
      </div>

      {data.exportInvalidated ? (
        <SarRegenerateExportCallout
          sar={sar}
          message={t('sar:documents.export_invalidated')}
          onResult={onExportResult}
        />
      ) : null}

      {uploadError ? (
        <Callout color="red" icon="error" iconColor="red" bordered role="alert">
          {uploadError}
        </Callout>
      ) : null}

      {pendingLink ? (
        <Callout color="red" icon="error" iconColor="red" bordered role="alert" align="start">
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <span>{t('sar:documents.link_failed', { fileName: pendingLink.fileName })}</span>
            <Button
              data-test="sar-document-retry-link"
              size="small"
              variant="secondary"
              disabled={busy}
              onClick={() => void linkCaseFile(pendingLink)}
            >
              {t('sar:documents.retry_link')}
            </Button>
          </div>
        </Callout>
      ) : null}

      {data.documents.length === 0 ? (
        <p className="text-s text-grey-secondary">{t('sar:documents.empty')}</p>
      ) : (
        <ul aria-label={t('sar:documents.list_label')} className="flex flex-col gap-sm">
          {data.documents.map((doc) => (
            <SarDocumentRow
              key={doc.caseFileId}
              sarId={sar.id}
              doc={doc}
              constraints={data.constraints}
              deliveryModes={data.deliveryModes}
              readOnly={readOnly}
              busy={busy}
              selectBlocker={sarDocumentSelectBlocker(doc, data.documents, data.constraints)}
              issues={sarDocumentIssues(doc, data.constraints)}
              onToggle={() => void handleToggle(doc)}
              onSave={handleSaveRow}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function SarDocumentRow({
  sarId,
  doc,
  constraints,
  deliveryModes,
  readOnly,
  busy,
  selectBlocker,
  issues,
  onToggle,
  onSave,
}: {
  sarId: string;
  doc: SarDeclarationDocument;
  constraints: SarDocumentConstraints;
  deliveryModes: readonly SarDocumentDeliveryMode[];
  readOnly: boolean;
  busy: boolean;
  selectBlocker: SarDocumentSelectBlockReason | null;
  issues: readonly SarDocumentIssue[];
  onToggle: () => void;
  onSave: (update: SarDocumentUpdate) => Promise<boolean>;
}) {
  const { t } = useTranslation(['sar']);
  const formatDateTime = useFormatDateTime();
  const baseId = useId();
  const fieldId = (suffix: string) => `${baseId}-${suffix}`;

  const [attachmentType, setAttachmentType] = useState(doc.attachmentType ?? '');
  const [label, setLabel] = useState(doc.label ?? '');
  const [deliveryMode, setDeliveryMode] = useState<SarDocumentDeliveryMode | ''>(
    doc.deliveryMode ?? deliveryModes[0] ?? '',
  );
  const [identity, setIdentity] = useState<SarDocumentIdentityDetails>(doc.identityDetails ?? EMPTY_IDENTITY);

  const effectiveType = attachmentType || null;
  const requiresIdentity = sarDocumentRequiresIdentity(effectiveType, constraints);
  const savedIdentity = doc.identityDetails ?? EMPTY_IDENTITY;
  const detailsDirty =
    (doc.attachmentType ?? '') !== attachmentType ||
    (doc.label ?? '') !== label.trim() ||
    (doc.deliveryMode ?? deliveryModes[0] ?? '') !== deliveryMode ||
    (requiresIdentity && IDENTITY_FIELDS.some(({ key }) => savedIdentity[key] !== identity[key]));
  const labelTooLong = constraints.labelMaxLength !== null && label.length > constraints.labelMaxLength;
  const missingIdentity = requiresIdentity && identity.documentNumber.trim() === '';
  const sizeLabel = formatDocumentSize(doc.size);
  const sourceLabel = doc.sourceLabel ?? t(sourceLabelKey[doc.source]);
  const createdLabel = doc.createdAt ? formatDateTime(doc.createdAt, { dateStyle: 'medium' }) : null;
  const subtitle = [sourceLabel, createdLabel, sizeLabel].filter(Boolean).join(' · ');
  const typeTagLabel = effectiveType
    ? (constraints.typeCodeList?.codes.find((code) => code.code === effectiveType)?.label ?? effectiveType)
    : sourceLabel;

  const saveDetails = () =>
    onSave({
      caseFileId: doc.caseFileId,
      selected: true,
      deliveryMode: deliveryMode || null,
      attachmentType: effectiveType,
      label: label.trim() || null,
      identityDetails: requiresIdentity ? identity : null,
    });

  // Transitions save these details first, or stop while they cannot be saved.
  useSarEditGuard(!readOnly && doc.selected && detailsDirty, {
    sarId,
    flush: () => (labelTooLong || missingIdentity ? Promise.resolve('incomplete') : saveDetails()),
    outsideFacts: true,
  });

  return (
    <li className="min-w-0">
      <Card
        color={doc.selected ? 'default' : 'grey'}
        className={cn('flex min-w-0 flex-col gap-sm p-md text-s', !doc.selected && 'border-grey-border')}
      >
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex min-w-0 flex-1 items-center gap-md">
            <Checkbox
              data-test="sar-document-select"
              data-sar-document={doc.caseFileId}
              id={fieldId('select')}
              size="small"
              checked={doc.selected}
              disabled={readOnly || busy || (!doc.selected && selectBlocker !== null)}
              aria-label={t('sar:documents.select_file', { fileName: doc.fileName })}
              onCheckedChange={onToggle}
            />
            <div className="flex min-w-0 flex-col gap-2xs">
              <label
                htmlFor={fieldId('select')}
                className={cn(
                  'cursor-pointer truncate font-semibold',
                  doc.selected ? 'text-grey-primary' : 'text-grey-secondary',
                )}
                dir="auto"
              >
                {doc.fileName}
              </label>
              <span className="truncate text-xs text-grey-secondary">{subtitle}</span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-xs">
            <Tag color="grey" size="small">
              {typeTagLabel}
            </Tag>
            {doc.selected && deliveryModes.length > 0 ? (
              deliveryModes.length > 1 && !readOnly ? (
                <select
                  aria-label={t('sar:documents.facts.delivery_mode')}
                  value={deliveryMode}
                  disabled={busy}
                  onChange={(event) =>
                    setDeliveryMode(SAR_DOCUMENT_DELIVERY_MODES.find((m) => m === event.target.value) ?? '')
                  }
                  className={DOCUMENT_SELECT_CLASS_NAME}
                >
                  {deliveryModes.map((mode) => (
                    <option key={mode} value={mode}>
                      {t(sarDeliveryModeLabelKey[mode])}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs text-grey-secondary">
                  {t(sarDeliveryModeLabelKey[deliveryMode || deliveryModes[0]!])}
                </span>
              )
            ) : null}
          </div>
        </div>

        {!doc.selected && selectBlocker ? (
          <p className="text-xs text-orange-primary">{t(selectBlockerKey[selectBlocker])}</p>
        ) : null}

        {doc.selected ? (
          <div className="border-grey-border flex min-w-0 flex-col gap-sm border-t pt-sm">
            <div className="grid grid-cols-1 gap-sm @min-[640px]/sar:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-2xs">
                <label htmlFor={fieldId('type')} className="text-xs font-medium text-grey-secondary">
                  {t('sar:documents.facts.type')}
                </label>
                {constraints.typeCodeList && constraints.typeCodeList.codes.length > 0 ? (
                  <select
                    id={fieldId('type')}
                    data-test="sar-document-type"
                    value={attachmentType}
                    disabled={readOnly || busy}
                    onChange={(event) => setAttachmentType(event.target.value)}
                    className={cn(DOCUMENT_SELECT_CLASS_NAME, 'w-full min-w-0')}
                  >
                    <option value="">{t('sar:field.select_placeholder')}</option>
                    {constraints.typeCodeList.codes.map((code) => (
                      <option key={code.code} value={code.code}>
                        {`${code.code} · ${code.label}`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id={fieldId('type')}
                    data-test="sar-document-type"
                    size="medium"
                    value={attachmentType}
                    disabled={readOnly || busy}
                    onChange={(event) => setAttachmentType(event.target.value)}
                  />
                )}
              </div>

              <div className="flex min-w-0 flex-col gap-2xs">
                <div className="flex items-baseline justify-between gap-xs">
                  <label htmlFor={fieldId('label')} className="text-xs font-medium text-grey-secondary">
                    {t('sar:documents.facts.label')}
                  </label>
                  {constraints.labelMaxLength !== null ? (
                    <span className="text-2xs text-grey-secondary">
                      {`${label.length}/${constraints.labelMaxLength}`}
                    </span>
                  ) : null}
                </div>
                <Input
                  id={fieldId('label')}
                  size="medium"
                  value={label}
                  disabled={readOnly || busy}
                  maxLength={constraints.labelMaxLength ?? undefined}
                  onChange={(event) => setLabel(event.target.value)}
                />
              </div>
            </div>

            {requiresIdentity ? (
              <fieldset className="border-grey-border flex min-w-0 flex-col gap-sm rounded-md border p-sm">
                <legend className="px-xs text-xs font-medium text-grey-secondary">
                  {t('sar:documents.facts.identity_details')}
                </legend>
                <div className="grid grid-cols-1 gap-sm @min-[640px]/sar:grid-cols-3">
                  {IDENTITY_FIELDS.map(({ key, labelKey, required, type }) => (
                    <div key={key} className="flex min-w-0 flex-col gap-2xs">
                      <label htmlFor={fieldId(key)} className="text-xs font-medium text-grey-secondary">
                        {t(labelKey)}
                      </label>
                      <Input
                        data-test={`sar-document-${key}`}
                        id={fieldId(key)}
                        size="medium"
                        type={type}
                        required={required}
                        disabled={readOnly || busy}
                        value={identity[key]}
                        onChange={(event) => setIdentity((prev) => ({ ...prev, [key]: event.target.value }))}
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {issues.map((issue) => (
              <p key={issue} className="text-xs text-red-primary">
                {t(docIssueKey[issue])}
              </p>
            ))}

            {!readOnly && detailsDirty ? (
              <div className="flex justify-end">
                <Button
                  data-test="sar-document-save"
                  size="small"
                  variant="primary"
                  disabled={busy || labelTooLong || missingIdentity}
                  onClick={() => {
                    if (!readOnly && !busy && !labelTooLong && !missingIdentity) void saveDetails();
                  }}
                >
                  {t('sar:documents.save_details')}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </Card>
    </li>
  );
}
