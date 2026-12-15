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
import { type SarEditorFlushResult } from '@app-builder/queries/sar/save-state';
import { isRedirect } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useCallback, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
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

type PendingLink = { caseFileId: string; fileName: string };

export function SarDocumentsTab({ sar }: { sar: Sar }) {
  const { t } = useTranslation(['sar', 'common']);
  const docsQuery = useSarDocumentsQuery(sar.id, { enabled: true });
  const updateDocs = useUpdateSarDocumentsMutation(sar);
  const uploadDoc = useUploadSarCaseDocumentMutation(sar);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadInputId = useId();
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
      if (!updated) {
        setPendingLink(target);
        return;
      }
      setPendingLink(null);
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
    try {
      await updateDocs.mutateAsync([
        {
          caseFileId: doc.caseFileId,
          selected: !doc.selected,
          ...(!doc.selected && data.deliveryModes[0]
            ? { deliveryMode: doc.deliveryMode ?? data.deliveryModes[0] }
            : {}),
        },
      ]);
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  }

  const formattedTotalSize = formatDocumentSize(totalSizeBytes);
  const formattedMaxTotal = formatDocumentSize(data.constraints.maxTotalSizeBytes);

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <div className="flex flex-wrap items-center gap-sm">
          <Typo variant="subtitle1" as="h3">
            {t('sar:documents.title')}
          </Typo>
          <Tag color={countExceeded ? 'red' : 'purple'} size="small">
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
              ref={fileInputRef}
              id={uploadInputId}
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
              variant="secondary"
              disabled={busy}
              aria-busy={uploadDoc.isPending || undefined}
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon
                icon={uploadDoc.isPending ? 'spinner' : 'plus'}
                className={uploadDoc.isPending ? 'size-4 animate-spin' : 'size-4'}
                aria-hidden
              />
              {t('sar:documents.add')}
            </Button>
          </div>
        ) : null}
      </div>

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

      {data.exportInvalidated ? (
        <Callout color="orange" icon="warning" iconColor="orange" bordered role="status">
          {t('sar:documents.export_invalidated')}
        </Callout>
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
            <Button size="small" variant="secondary" disabled={busy} onClick={() => void linkCaseFile(pendingLink)}>
              {t('sar:documents.retry_link')}
            </Button>
          </div>
        </Callout>
      ) : null}

      {data.documents.length === 0 ? (
        <p className="text-s text-grey-secondary">{t('sar:documents.empty')}</p>
      ) : (
        <ul aria-label={t('sar:documents.list_label')} className="flex flex-col gap-sm">
          {data.documents.map((doc) => {
            const blocker = sarDocumentSelectBlocker(doc, data.documents, data.constraints);
            const issues = sarDocumentIssues(doc, data.constraints);
            return (
              <SarDocumentRow
                key={doc.caseFileId}
                sar={sar}
                doc={doc}
                constraints={data.constraints}
                deliveryModes={data.deliveryModes}
                readOnly={readOnly}
                busy={busy}
                selectBlocker={blocker}
                issues={issues}
                onToggle={() => void handleToggle(doc)}
              />
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SarDocumentRow({
  sar,
  doc,
  constraints,
  deliveryModes,
  readOnly,
  busy,
  selectBlocker,
  issues,
  onToggle,
}: {
  sar: Sar;
  doc: SarDeclarationDocument;
  constraints: SarDocumentConstraints;
  deliveryModes: readonly SarDocumentDeliveryMode[];
  readOnly: boolean;
  busy: boolean;
  selectBlocker: SarDocumentSelectBlockReason | null;
  issues: readonly SarDocumentIssue[];
  onToggle: () => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const updateDocs = useUpdateSarDocumentsMutation(sar);
  const ids = {
    select: useId(),
    type: useId(),
    label: useId(),
    delivery: useId(),
    docNumber: useId(),
    authority: useId(),
    country: useId(),
    issueDate: useId(),
    expiryDate: useId(),
  };

  const [attachmentType, setAttachmentType] = useState(doc.attachmentType ?? '');
  const [label, setLabel] = useState(doc.label ?? '');
  const [deliveryMode, setDeliveryMode] = useState<SarDocumentDeliveryMode | ''>(
    doc.deliveryMode ?? deliveryModes[0] ?? '',
  );
  const [identity, setIdentity] = useState<SarDocumentIdentityDetails>(doc.identityDetails ?? EMPTY_IDENTITY);

  const effectiveType = attachmentType || null;
  const requiresIdentity = sarDocumentRequiresIdentity(effectiveType, constraints);
  const detailsDirty =
    (doc.attachmentType ?? '') !== attachmentType ||
    (doc.label ?? '') !== label.trim() ||
    (doc.deliveryMode ?? deliveryModes[0] ?? '') !== deliveryMode ||
    (requiresIdentity && JSON.stringify(doc.identityDetails ?? EMPTY_IDENTITY) !== JSON.stringify(identity));
  const labelTooLong = constraints.labelMaxLength !== null && label.length > constraints.labelMaxLength;
  const missingIdentity = requiresIdentity && identity.documentNumber.trim() === '';
  const sizeLabel = formatDocumentSize(doc.size);

  async function saveDetails(): Promise<boolean> {
    try {
      const updated = await updateDocs.mutateAsync([
        {
          caseFileId: doc.caseFileId,
          selected: true,
          deliveryMode: deliveryMode || null,
          attachmentType: effectiveType,
          label: label.trim() || null,
          identityDetails: requiresIdentity ? identity : null,
        },
      ]);
      return updated !== null;
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
      return false;
    }
  }

  function handleSaveDetails() {
    if (readOnly || busy || labelTooLong || missingIdentity) return;
    void saveDetails();
  }

  // Transitions save these details first, or stop while they cannot be saved.
  const flushDetailsRef = useRef<() => Promise<SarEditorFlushResult>>(() => Promise.resolve(true));
  flushDetailsRef.current = () => (labelTooLong || missingIdentity ? Promise.resolve('incomplete') : saveDetails());
  const flushDetails = useCallback(() => flushDetailsRef.current(), []);
  useSarEditGuard(!readOnly && doc.selected && detailsDirty, {
    sarId: sar.id,
    flush: flushDetails,
    outsideFacts: true,
  });

  return (
    <li>
      <Card className="flex flex-col gap-sm p-md text-s">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <div className="flex min-w-0 items-center gap-sm">
            <input
              id={ids.select}
              type="checkbox"
              checked={doc.selected}
              disabled={readOnly || busy || (!doc.selected && selectBlocker !== null)}
              aria-label={t('sar:documents.select_file', { fileName: doc.fileName })}
              onChange={onToggle}
            />
            <label htmlFor={ids.select} className="truncate font-medium" dir="auto">
              {doc.fileName}
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-xs">
            <Tag color="grey" size="small">
              {doc.sourceLabel ?? t(sourceLabelKey[doc.source])}
            </Tag>
            <Tag color="grey" size="small">
              {doc.mimeType}
            </Tag>
            {sizeLabel ? <span className="text-xs text-grey-secondary">{sizeLabel}</span> : null}
            {doc.selected ? (
              <Tag color="purple" size="small">
                {t('sar:documents.linked')}
              </Tag>
            ) : null}
          </div>
        </div>

        {!doc.selected && selectBlocker ? (
          <p className="text-xs text-orange-primary">{t(selectBlockerKey[selectBlocker])}</p>
        ) : null}

        {doc.selected ? (
          <div className="border-grey-border flex flex-col gap-sm border-t pt-sm">
            <div className="grid grid-cols-1 gap-sm @min-[640px]/sar:grid-cols-3">
              <div className="flex flex-col gap-2xs">
                <label htmlFor={ids.type} className="text-xs font-medium text-grey-secondary">
                  {t('sar:documents.facts.type')}
                </label>
                {constraints.typeCodeList && constraints.typeCodeList.codes.length > 0 ? (
                  <select
                    id={ids.type}
                    value={attachmentType}
                    disabled={readOnly || busy}
                    onChange={(event) => setAttachmentType(event.target.value)}
                    className="border-grey-border bg-surface-card text-grey-primary h-8 rounded-md border px-2 text-xs outline-none focus:border-purple-primary disabled:opacity-60"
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
                    id={ids.type}
                    value={attachmentType}
                    disabled={readOnly || busy}
                    onChange={(event) => setAttachmentType(event.target.value)}
                  />
                )}
              </div>

              <div className="flex flex-col gap-2xs">
                <div className="flex items-center justify-between gap-xs">
                  <label htmlFor={ids.label} className="text-xs font-medium text-grey-secondary">
                    {t('sar:documents.facts.label')}
                  </label>
                  {constraints.labelMaxLength !== null ? (
                    <span className="text-2xs text-grey-secondary">
                      {`${label.length}/${constraints.labelMaxLength}`}
                    </span>
                  ) : null}
                </div>
                <Input
                  id={ids.label}
                  value={label}
                  disabled={readOnly || busy}
                  maxLength={constraints.labelMaxLength ?? undefined}
                  onChange={(event) => setLabel(event.target.value)}
                />
              </div>

              {deliveryModes.length > 0 ? (
                <div className="flex flex-col gap-2xs">
                  <label htmlFor={ids.delivery} className="text-xs font-medium text-grey-secondary">
                    {t('sar:documents.facts.delivery_mode')}
                  </label>
                  {deliveryModes.length > 1 && !readOnly ? (
                    <select
                      id={ids.delivery}
                      value={deliveryMode}
                      disabled={busy}
                      onChange={(event) =>
                        setDeliveryMode(SAR_DOCUMENT_DELIVERY_MODES.find((m) => m === event.target.value) ?? '')
                      }
                      className="border-grey-border bg-surface-card text-grey-primary h-8 rounded-md border px-2 text-xs outline-none focus:border-purple-primary"
                    >
                      {deliveryModes.map((mode) => (
                        <option key={mode} value={mode}>
                          {t(sarDeliveryModeLabelKey[mode])}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span id={ids.delivery} className="flex h-8 items-center text-xs text-grey-primary">
                      {t(sarDeliveryModeLabelKey[deliveryMode || deliveryModes[0]!])}
                    </span>
                  )}
                </div>
              ) : null}
            </div>

            {requiresIdentity ? (
              <fieldset className="border-grey-border flex flex-col gap-sm rounded-md border p-sm">
                <legend className="px-xs text-xs font-medium text-grey-secondary">
                  {t('sar:documents.facts.identity_details')}
                </legend>
                <div className="grid grid-cols-1 gap-sm @min-[640px]/sar:grid-cols-3">
                  <div className="flex flex-col gap-2xs">
                    <label htmlFor={ids.docNumber} className="text-xs text-grey-secondary">
                      {t('sar:documents.facts.document_number')}
                    </label>
                    <Input
                      id={ids.docNumber}
                      required
                      disabled={readOnly || busy}
                      value={identity.documentNumber}
                      onChange={(event) => setIdentity((prev) => ({ ...prev, documentNumber: event.target.value }))}
                    />
                  </div>
                  <div className="flex flex-col gap-2xs">
                    <label htmlFor={ids.authority} className="text-xs text-grey-secondary">
                      {t('sar:documents.facts.issuing_authority')}
                    </label>
                    <Input
                      id={ids.authority}
                      disabled={readOnly || busy}
                      value={identity.issuingAuthority}
                      onChange={(event) => setIdentity((prev) => ({ ...prev, issuingAuthority: event.target.value }))}
                    />
                  </div>
                  <div className="flex flex-col gap-2xs">
                    <label htmlFor={ids.country} className="text-xs text-grey-secondary">
                      {t('sar:documents.facts.issuing_country')}
                    </label>
                    <Input
                      id={ids.country}
                      disabled={readOnly || busy}
                      value={identity.issuingCountry}
                      onChange={(event) => setIdentity((prev) => ({ ...prev, issuingCountry: event.target.value }))}
                    />
                  </div>
                  <div className="flex flex-col gap-2xs">
                    <label htmlFor={ids.issueDate} className="text-xs text-grey-secondary">
                      {t('sar:documents.facts.issue_date')}
                    </label>
                    <Input
                      id={ids.issueDate}
                      type="date"
                      disabled={readOnly || busy}
                      value={identity.issueDate}
                      onChange={(event) => setIdentity((prev) => ({ ...prev, issueDate: event.target.value }))}
                    />
                  </div>
                  <div className="flex flex-col gap-2xs">
                    <label htmlFor={ids.expiryDate} className="text-xs text-grey-secondary">
                      {t('sar:documents.facts.expiry_date')}
                    </label>
                    <Input
                      id={ids.expiryDate}
                      type="date"
                      disabled={readOnly || busy}
                      value={identity.expiryDate}
                      onChange={(event) => setIdentity((prev) => ({ ...prev, expiryDate: event.target.value }))}
                    />
                  </div>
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
                  size="small"
                  variant="primary"
                  disabled={busy || labelTooLong || missingIdentity}
                  onClick={handleSaveDetails}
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
