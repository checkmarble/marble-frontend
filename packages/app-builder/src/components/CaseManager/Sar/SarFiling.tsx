import { Callout } from '@app-builder/components/Callout';
import {
  SAR_ACKNOWLEDGMENT_MAX_BYTES,
  type Sar,
  type SarAcknowledgment,
  type SarExport,
  type SarFilingBlocker,
  sarFormatFamily,
} from '@app-builder/models/sar';
import { formatDocumentSize, type SarExportDocument } from '@app-builder/models/sar-documents';
import { sarExportDownloadUrl } from '@app-builder/queries/sar/exports';
import { useTransitionSarMutation, useUploadSarAcknowledgmentMutation } from '@app-builder/queries/sar/lifecycle';
import { useFormatDateTime } from '@app-builder/utils/format';
import { isRedirect } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Temporal } from 'temporal-polyfill';
import { Button, Input, Modal, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { sarDeliveryModeLabelKey } from './SarDocumentsTab';
import { useFormatSarDate } from './SarLifecycle';
import { SarDownloadLink } from './SarShared';
import { SarXsdCheckSummary } from './SarXsdCheck';

export const sarFilingBlockerKey = {
  no_export: 'sar:filing.blocked.no_export',
  outdated: 'sar:filing.blocked.outdated',
  not_latest: 'sar:filing.blocked.not_latest',
  xsd_failed: 'sar:filing.blocked.xsd_failed',
  documents_outdated: 'sar:filing.blocked.documents_outdated',
} as const satisfies Record<SarFilingBlocker, ParseKeys<['sar']>>;

function sarAcknowledgmentDownloadUrl(sarId: string, acknowledgmentId: string): string {
  return `/ressources/sar/acknowledgment/${encodeURIComponent(sarId)}/${encodeURIComponent(acknowledgmentId)}`;
}

function today(): string {
  return Temporal.Now.plainDateISO().toString();
}

type FilingFailure = 'upload' | 'file' | null;

/** Downloading never files: only this dialog records the filing, and a failed upload or filing leaves it unfiled. */
export function SarFileAction({
  sar,
  selected,
  blocked,
  label,
  open,
  onOpenChange,
}: {
  sar: Sar;
  selected: SarExport | null;
  blocked: boolean;
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const formatDateTime = useFormatDateTime();
  const baseId = useId();
  const ids = { receipt: `${baseId}-receipt`, date: `${baseId}-date`, file: `${baseId}-file` };
  const [receipt, setReceipt] = useState('');
  const [filedAt, setFiledAt] = useState(today);
  const [file, setFile] = useState<File | null>(null);
  // Kept across retries: a filing that failed after the upload sends the same acknowledgment again.
  const [uploaded, setUploaded] = useState<{ file: File; acknowledgment: SarAcknowledgment } | null>(null);
  const [failure, setFailure] = useState<FilingFailure>(null);
  const upload = useUploadSarAcknowledgmentMutation(sar);
  const transition = useTransitionSarMutation(sar);
  const busy = upload.isPending || transition.isPending;
  const tooLarge = file !== null && file.size > SAR_ACKNOWLEDGMENT_MAX_BYTES;
  const fileValid = file === null || (file.size > 0 && !tooLarge);
  const complete = selected !== null && receipt.trim() !== '' && filedAt !== '' && fileValid;

  async function submit() {
    if (!complete || blocked || busy || !selected) return;
    setFailure(null);
    let acknowledgment = file && uploaded?.file === file ? uploaded.acknowledgment : null;
    if (file && !acknowledgment) {
      try {
        acknowledgment = await upload.mutateAsync(file);
        setUploaded({ file, acknowledgment });
      } catch (error) {
        if (isRedirect(error)) throw error;
        setFailure('upload');
        return;
      }
    }
    try {
      const filed = await transition.mutateAsync({
        action: 'file',
        exportId: selected.id,
        receiptReference: receipt.trim(),
        filedAt,
        ...(acknowledgment ? { acknowledgmentId: acknowledgment.id } : {}),
      });
      if (!filed) {
        setFailure('file');
        return;
      }
      onOpenChange(false);
    } catch (error) {
      if (isRedirect(error)) throw error;
      setFailure('file');
    }
  }

  return (
    <Modal.Root
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next) {
          setReceipt('');
          setFiledAt(today());
          setFile(null);
          setUploaded(null);
          setFailure(null);
        }
        onOpenChange(next);
      }}
    >
      <Modal.Trigger asChild>
        <Button data-test="sar-file" variant="primary" disabled={blocked} aria-keyshortcuts="Meta+Enter Control+Enter">
          {label}
        </Button>
      </Modal.Trigger>
      <Modal.Content>
        <Modal.Title>{t('sar:filing.mark_as_filed')}</Modal.Title>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-col gap-md p-lg text-s">
            <p className="text-grey-secondary">
              {t('sar:filing.description', { format: sarFormatFamily(sar.formatKey).toUpperCase() })}
            </p>
            {selected ? (
              <div className="border-grey-border flex justify-between gap-xs rounded-md border p-sm">
                <span className="font-medium">
                  {t('sar:filing.export', {
                    version: selected.version,
                    date: formatDateTime(selected.createdAt, { dateStyle: 'medium', timeStyle: 'short' }),
                  })}
                </span>
                <SarXsdCheckSummary check={selected.xsdCheck} />
              </div>
            ) : null}
            <div className="flex flex-col gap-xs">
              <label htmlFor={ids.receipt} className="font-medium">
                {t('sar:filing.receipt_reference')}
              </label>
              <Input
                data-test="sar-filing-receipt"
                id={ids.receipt}
                required
                maxLength={200}
                value={receipt}
                onChange={(event) => setReceipt(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor={ids.date} className="font-medium">
                {t('sar:filing.filed_at')}
              </label>
              <Input
                id={ids.date}
                type="date"
                required
                max={today()}
                value={filedAt}
                onChange={(event) => setFiledAt(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor={ids.file} className="font-medium">
                {t('sar:filing.acknowledgment')}{' '}
                <span className="text-grey-secondary font-normal">{t('sar:actions.optional')}</span>
              </label>
              <input
                data-test="sar-filing-acknowledgment"
                id={ids.file}
                type="file"
                className="text-s"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setFailure(null);
                }}
              />
              {tooLarge ? (
                <span className="text-red-primary text-xs">
                  {t('sar:filing.acknowledgment_too_large', { size: SAR_ACKNOWLEDGMENT_MAX_BYTES / (1024 * 1024) })}
                </span>
              ) : null}
            </div>
            {failure ? (
              <Callout data-test="sar-filing-error" color="red" icon="error" iconColor="red" bordered role="alert">
                {t(
                  failure === 'upload'
                    ? 'sar:filing.upload_failed'
                    : file && uploaded?.file === file
                      ? 'sar:filing.file_failed'
                      : 'sar:filing.file_failed_without_acknowledgment',
                )}
              </Callout>
            ) : null}
          </div>
          <Modal.Footer>
            <Modal.FooterButton isCloseButton label={t('common:cancel')} />
            <Modal.FooterButton
              data-test="sar-filing-submit"
              type="submit"
              label={failure ? t('sar:filing.retry') : t('sar:filing.mark_as_filed')}
              disabled={!complete || blocked}
              isLoading={busy}
            />
          </Modal.Footer>
        </form>
      </Modal.Content>
    </Modal.Root>
  );
}

export function SarFiledArtifacts({
  sar,
  exports,
  frozenDocuments,
}: {
  sar: Sar;
  exports: SarExport[];
  frozenDocuments?: readonly SarExportDocument[];
}) {
  const { t } = useTranslation(['sar']);
  const formatSarDate = useFormatSarDate();
  const filing = sar.filing;
  if (sar.status !== 'filed' || !filing) return null;
  const filedExport = exports.find((item) => item.id === filing.exportId) ?? null;
  const documents =
    filing.documents.length > 0
      ? filing.documents
      : filedExport && filedExport.documents.length > 0
        ? filedExport.documents
        : (frozenDocuments ?? []);
  return (
    <section aria-label={t('sar:filing.artifacts')} className="flex shrink-0 flex-col gap-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-md gap-y-xs text-s">
        <dt className="text-grey-secondary">{t('sar:filing.receipt_reference')}</dt>
        <dd className="font-mono">{filing.receiptReference}</dd>
        <dt className="text-grey-secondary">{t('sar:filing.filed_at')}</dt>
        <dd>{formatSarDate(filing.filedAt)}</dd>
      </dl>
      <ul className="border-grey-border divide-grey-border divide-y rounded-md border">
        <li className="flex flex-wrap items-center justify-between gap-sm px-md py-sm text-s">
          <span className="flex items-center gap-sm">
            <Icon icon="lock" className="text-grey-secondary size-4" aria-hidden />
            {t('sar:filing.filed_file', { version: filedExport?.version ?? '?' })}
          </span>
          <SarDownloadLink href={sarExportDownloadUrl(sar.id, filing.exportId)} label={t('sar:review.download')} />
        </li>
        {filing.acknowledgment ? (
          <li className="flex flex-wrap items-center justify-between gap-sm px-md py-sm text-s">
            <span className="flex items-center gap-sm">
              <Icon icon="attachment" className="text-grey-secondary size-4" aria-hidden />
              <span className="font-mono">{filing.acknowledgment.fileName}</span>
              <span className="text-grey-secondary text-xs">{t('sar:filing.acknowledgment')}</span>
            </span>
            <SarDownloadLink
              href={sarAcknowledgmentDownloadUrl(sar.id, filing.acknowledgment.id)}
              label={t('sar:filing.download_acknowledgment')}
            />
          </li>
        ) : null}
      </ul>
      {documents.length > 0 ? (
        <section aria-label={t('sar:documents.frozen_title')} className="flex flex-col gap-xs">
          <Typo variant="subtitle2" as="h3">
            {t('sar:documents.frozen_count', { count: documents.length })}
          </Typo>
          <ul className="border-grey-border divide-grey-border divide-y rounded-md border">
            {documents.map((doc) => {
              const sizeLabel = formatDocumentSize(doc.size);
              return (
                <li
                  key={doc.caseFileId}
                  className="flex flex-wrap items-center justify-between gap-sm px-md py-sm text-s"
                >
                  <span className="flex flex-wrap items-center gap-xs">
                    <Icon icon="lock" className="text-grey-secondary size-3.5" aria-hidden />
                    <span className="font-medium" dir="auto">
                      {doc.fileName}
                    </span>
                    {doc.attachmentType ? (
                      <Tag color="grey" size="small">
                        {doc.attachmentType}
                      </Tag>
                    ) : null}
                    {doc.label ? (
                      <span className="text-grey-secondary text-xs" dir="auto">
                        {doc.label}
                      </span>
                    ) : null}
                    {doc.deliveryMode ? (
                      <Tag color="grey" size="small">
                        {t(sarDeliveryModeLabelKey[doc.deliveryMode])}
                      </Tag>
                    ) : null}
                    {sizeLabel ? <span className="text-grey-secondary text-xs">{sizeLabel}</span> : null}
                  </span>
                  <SarDownloadLink
                    href={`/ressources/cases/download-file/${encodeURIComponent(doc.caseFileId)}`}
                    label={t('sar:documents.download')}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
