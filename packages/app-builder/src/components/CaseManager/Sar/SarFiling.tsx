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
import { Button, CtaV2ClassName, Input, Modal, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { sarDeliveryModeLabelKey } from './SarDocumentsTab';
import { useFormatSarDate } from './SarLifecycle';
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
  describedBy,
  label,
  open,
  onOpenChange,
}: {
  sar: Sar;
  selected: SarExport | null;
  blocked: boolean;
  describedBy?: string;
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const formatDateTime = useFormatDateTime();
  const ids = { receipt: useId(), date: useId(), file: useId() };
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
  const complete =
    selected !== null && receipt.trim() !== '' && filedAt !== '' && file !== null && file.size > 0 && !tooLarge;

  async function submit() {
    if (!complete || blocked || busy || !selected || !file) return;
    setFailure(null);
    let acknowledgment = uploaded?.file === file ? uploaded.acknowledgment : null;
    if (!acknowledgment) {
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
        acknowledgmentId: acknowledgment.id,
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
        <Button
          variant="primary"
          disabled={blocked}
          aria-describedby={describedBy}
          aria-keyshortcuts="Meta+Enter Control+Enter"
        >
          {label}
        </Button>
      </Modal.Trigger>
      <Modal.Content>
        <Modal.Title>{t('sar:filing.title')}</Modal.Title>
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
              <div className="border-grey-border flex flex-col gap-xs rounded-md border p-sm">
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
                {t('sar:filing.acknowledgment')}
              </label>
              <input
                id={ids.file}
                type="file"
                aria-required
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
              <Callout color="red" icon="error" iconColor="red" bordered role="alert">
                {t(failure === 'upload' ? 'sar:filing.upload_failed' : 'sar:filing.file_failed')}
              </Callout>
            ) : null}
          </div>
          <Modal.Footer>
            <Modal.FooterButton isCloseButton label={t('common:cancel')} />
            <Modal.FooterButton
              type="submit"
              label={failure ? t('sar:filing.retry') : t('sar:filing.submit')}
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
          <a
            href={sarExportDownloadUrl(sar.id, filing.exportId)}
            download
            className={CtaV2ClassName({ variant: 'secondary', appearance: 'link', size: 'small' })}
          >
            <Icon icon="download" className="size-4" />
            {t('sar:review.download')}
          </a>
        </li>
        {filing.acknowledgment ? (
          <li className="flex flex-wrap items-center justify-between gap-sm px-md py-sm text-s">
            <span className="flex items-center gap-sm">
              <Icon icon="attachment" className="text-grey-secondary size-4" aria-hidden />
              <span className="font-mono">{filing.acknowledgment.fileName}</span>
              <span className="text-grey-secondary text-xs">{t('sar:filing.acknowledgment')}</span>
            </span>
            <a
              href={sarAcknowledgmentDownloadUrl(sar.id, filing.acknowledgment.id)}
              download
              className={CtaV2ClassName({ variant: 'secondary', appearance: 'link', size: 'small' })}
            >
              <Icon icon="download" className="size-4" />
              {t('sar:filing.download_acknowledgment')}
            </a>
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
                  <a
                    href={`/ressources/cases/download-file/${encodeURIComponent(doc.caseFileId)}`}
                    download
                    className={CtaV2ClassName({ variant: 'secondary', appearance: 'link', size: 'small' })}
                  >
                    <Icon icon="download" className="size-4" />
                    {t('sar:documents.download')}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
