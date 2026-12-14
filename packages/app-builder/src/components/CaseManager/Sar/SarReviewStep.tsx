import { Callout } from '@app-builder/components/Callout';
import { Spinner } from '@app-builder/components/Spinner';
import { type Sar, type SarExport, sarFormatFamily } from '@app-builder/models/sar';
import { sarExportDownloadUrl, useSarExportContentQuery, useSarExportsQuery } from '@app-builder/queries/sar/exports';
import { useFormatDateTime } from '@app-builder/utils/format';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, CtaV2ClassName, cn, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

type SarReviewStepProps = {
  sar: Sar;
  onBack: () => void;
};

export function SarReviewStep({ sar, onBack }: SarReviewStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const formatDateTime = useFormatDateTime();
  const exportsQuery = useSarExportsQuery(sar.id);
  const exports = exportsQuery.data ?? [];
  const [selectedExportId, setSelectedExportId] = useState<string | null>(null);
  const activeExport: SarExport | null = exports.find((item) => item.id === selectedExportId) ?? exports[0] ?? null;
  const historical = activeExport !== null && activeExport.id !== exports[0]?.id;
  const contentQuery = useSarExportContentQuery(sar.id, activeExport?.id ?? null);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-lg overflow-y-auto overscroll-y-contain p-md">
        {exportsQuery.isPending ? (
          <Spinner className="size-6" />
        ) : exportsQuery.isError ? (
          <p className="text-s text-red-primary">{t('common:global_error')}</p>
        ) : !activeExport ? (
          <p className="text-s text-grey-secondary">{t('sar:review.empty')}</p>
        ) : (
          <>
            {activeExport.version < sar.version ? (
              <Callout role="status" color="orange" icon="warning" className="shrink-0">
                {t('sar:review.outdated', { exported: activeExport.version, current: sar.version })}
              </Callout>
            ) : null}
            <Card
              as="section"
              aria-label={t('sar:review.xml_section')}
              className="flex shrink-0 flex-col overflow-hidden p-0"
            >
              <header className="border-grey-border bg-grey-background-light flex flex-wrap items-center justify-between gap-sm border-b px-md py-sm">
                <div className="flex flex-wrap items-center gap-sm text-s">
                  <Icon icon="code" className="size-4 text-purple-primary" />
                  <span className="font-medium">
                    {t('sar:review.xml_title', { format: sarFormatFamily(sar.formatKey).toUpperCase() })}
                  </span>
                  <span className="text-xs text-grey-secondary">
                    {formatDateTime(activeExport.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                  <Tag color="grey" size="small">
                    {t('sar:review.version', { version: activeExport.version })}
                  </Tag>
                  {historical ? (
                    <Tag color="orange" size="small">
                      {t('sar:review.historical')}
                    </Tag>
                  ) : null}
                </div>
                <a
                  href={sarExportDownloadUrl(sar.id, activeExport.id)}
                  aria-label={
                    historical ? t('sar:review.download_version', { version: activeExport.version }) : undefined
                  }
                  download
                  className={CtaV2ClassName({ variant: 'primary', size: 'small' })}
                >
                  <Icon icon="download" className="size-4" />
                  {t('sar:review.download')}
                </a>
              </header>
              <div className="p-md">
                {contentQuery.isPending ? (
                  <Spinner className="size-5" />
                ) : contentQuery.isError ? (
                  <p className="text-s text-red-primary">{t('common:global_error')}</p>
                ) : (
                  <pre
                    aria-label={t('sar:review.xml_view')}
                    className="bg-grey-background-light max-h-[32rem] overflow-auto rounded-md p-md font-mono text-xs whitespace-pre"
                  >
                    <code>{contentQuery.data}</code>
                  </pre>
                )}
              </div>
            </Card>

            <section aria-label={t('sar:review.exports.title')} className="flex flex-col gap-sm">
              <Typo variant="subtitle1">{t('sar:review.exports.title')}</Typo>
              <ul className="border-grey-border divide-grey-border divide-y rounded-md border">
                {exports.map((item, index) => {
                  const selected = item.id === activeExport.id;
                  const formattedDate = formatDateTime(item.createdAt, { dateStyle: 'medium', timeStyle: 'short' });
                  return (
                    <li
                      key={item.id}
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-sm px-md py-sm text-s',
                        selected && 'bg-purple-background-light',
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={selected}
                        className="flex flex-wrap items-center gap-sm text-start hover:underline"
                        onClick={() => setSelectedExportId(item.id)}
                      >
                        <span className="font-medium">{formattedDate}</span>
                        <Tag color="grey" size="small">
                          {t('sar:review.version', { version: item.version })}
                        </Tag>
                        {index === 0 ? (
                          <Tag color="purple" size="small">
                            {t('sar:review.exports.latest')}
                          </Tag>
                        ) : null}
                      </button>
                      <a
                        href={sarExportDownloadUrl(sar.id, item.id)}
                        download
                        aria-label={t('sar:review.exports.download_at', { date: formattedDate })}
                        className={CtaV2ClassName({ variant: 'secondary', appearance: 'link', size: 'small' })}
                      >
                        <Icon icon="download" className="size-4" />
                        {t('sar:review.download')}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          </>
        )}
      </div>

      <footer className="border-grey-border flex shrink-0 items-center justify-start border-t px-md py-sm">
        <Button variant="secondary" aria-keyshortcuts="Meta+ArrowLeft Control+ArrowLeft" onClick={onBack}>
          {t('sar:review.back')}
        </Button>
      </footer>
    </div>
  );
}
