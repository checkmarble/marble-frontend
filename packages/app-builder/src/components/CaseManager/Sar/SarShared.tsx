import { Callout } from '@app-builder/components/Callout';
import { type Sar, type SarStep, type SarValue, sarFilingBlockers } from '@app-builder/models/sar';
import { isSarDraftReadOnly } from '@app-builder/models/sar-draft';
import { useSarDocumentsQuery } from '@app-builder/queries/sar/documents';
import {
  type SarExportResult,
  sarCreateExportMutationKey,
  useCreateSarExportMutation,
  useSarExportsQuery,
} from '@app-builder/queries/sar/exports';
import { useSarAction } from '@app-builder/queries/sar/sar-write';
import { canFileSar, useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useIsMutating } from '@tanstack/react-query';
import { type ParseKeys } from 'i18next';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, CtaV2ClassName, cn, type TagProps } from 'ui-design-system';
import { Icon } from 'ui-icons';

export const sarStepLabelKey = {
  inputs: 'sar:steps.inputs',
  draft: 'sar:steps.draft',
  review: 'sar:steps.review',
} as const satisfies Record<SarStep, ParseKeys<['sar']>>;

export const sarConfidenceLabelKey = {
  high: 'sar:draft.confidence.high',
  medium: 'sar:draft.confidence.medium',
  low: 'sar:draft.confidence.low',
} as const satisfies Record<NonNullable<SarValue['confidence']>, ParseKeys<['sar']>>;

export const sarConfidenceColor = {
  high: 'green',
  medium: 'purple',
  low: 'orange',
} as const satisfies Record<NonNullable<SarValue['confidence']>, TagProps['color']>;

export function SarDownloadLink({
  href,
  label,
  ariaLabel,
  variant = 'secondary',
  appearance = 'link',
}: {
  href: string;
  label: string;
  ariaLabel?: string;
  variant?: 'primary' | 'secondary';
  appearance?: 'filled' | 'stroked' | 'link';
}) {
  return (
    <a href={href} download aria-label={ariaLabel} className={CtaV2ClassName({ variant, appearance, size: 'small' })}>
      <Icon icon="download" className="size-4" />
      {label}
    </a>
  );
}

export function SarCollapsibleCard({
  color,
  defaultOpen = true,
  title,
  titleClassName,
  iconClassName,
  badges,
  toggleDataTest,
  children,
}: {
  color?: 'purple';
  defaultOpen?: boolean;
  title: string;
  titleClassName: string;
  iconClassName: string;
  badges?: ReactNode | ((open: boolean) => ReactNode);
  toggleDataTest?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation(['sar']);
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);
  const open = manualOpen ?? defaultOpen;

  return (
    <Card color={color} className="flex flex-col gap-sm p-2.5 text-xs">
      <button
        type="button"
        data-test={toggleDataTest}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-xs text-start"
        onClick={() => setManualOpen(!open)}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-xs">
          <Icon
            icon="caret-down"
            className={cn('size-3.5 shrink-0 transition-transform', iconClassName, !open && '-rotate-90')}
            aria-hidden
          />
          <span className={cn('text-2xs font-semibold uppercase', titleClassName)}>{title}</span>
          {typeof badges === 'function' ? badges(open) : badges}
        </div>
        <span className="text-2xs text-purple-primary shrink-0 font-medium">
          {t(open ? 'sar:panel.agent.collapse' : 'sar:panel.agent.expand')}
        </span>
      </button>
      {open ? children : null}
    </Card>
  );
}

export function SarInlineConfirm({
  ariaLabel,
  prompt,
  promptClassName,
  confirmLabel,
  disabled,
  onConfirm,
  onCancel,
}: {
  ariaLabel?: string;
  prompt: string;
  promptClassName?: string;
  confirmLabel: string;
  disabled: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation(['common']);
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap items-center gap-xs">
      <span className={cn('text-grey-secondary', promptClassName)}>{prompt}</span>
      <Button data-test="sar-inline-confirm" variant="primary" size="small" disabled={disabled} onClick={onConfirm}>
        {confirmLabel}
      </Button>
      <Button variant="secondary" appearance="link" size="small" onClick={onCancel}>
        {t('common:cancel')}
      </Button>
    </div>
  );
}

export function SarRegenerateExportCallout({
  sar,
  message,
  onResult,
}: {
  sar: Sar;
  message: ReactNode;
  onResult: (result: SarExportResult) => void;
}) {
  const { t } = useTranslation(['sar']);
  const runAction = useSarAction();
  const createExport = useCreateSarExportMutation(sar);
  const readOnly = isSarDraftReadOnly(sar);
  const exporting = useIsMutating({ mutationKey: sarCreateExportMutationKey(sar.id) }) > 0;

  async function handleGenerateReport() {
    const result = await runAction(() => createExport.mutateAsync());
    if (result) onResult(result);
  }

  return (
    <Callout color="orange" icon="warning" iconColor="orange" bordered role="status" className="shrink-0">
      <div className="flex flex-1 flex-wrap items-center justify-between gap-sm">
        <span>{message}</span>
        {!readOnly ? (
          <Button
            data-test="sar-regenerate-export"
            variant="primary"
            size="small"
            disabled={exporting}
            aria-busy={exporting || undefined}
            onClick={() => void handleGenerateReport()}
          >
            {exporting ? <Icon icon="spinner" className="size-4 animate-spin" aria-hidden /> : null}
            {exporting ? t('sar:export.generating') : t('sar:export.generate')}
          </Button>
        ) : null}
      </div>
    </Callout>
  );
}

/** Shared review-readiness state for Review & file and the Case Agent readiness card. */
export function useSarReviewReadiness(sar: Sar) {
  const capabilities = useSarCapabilities();
  const exportsQuery = useSarExportsQuery(sar.id);
  const documentsQuery = useSarDocumentsQuery(sar.id, { enabled: capabilities.documents });
  const exporting = useIsMutating({ mutationKey: sarCreateExportMutationKey(sar.id) }) > 0;

  const exports = exportsQuery.data ?? [];
  const latest = exports[0] ?? null;
  const documentsInvalidated = documentsQuery.data?.exportInvalidated ?? false;
  const linkedDocumentsCount =
    documentsQuery.data?.documents.filter((doc) => doc.selected).length ?? sar.linkedDocumentsCount;

  const latestFilingBlockers = sarFilingBlockers({ sar, selected: latest, latest, documentsInvalidated });

  return {
    exportsQuery,
    documentsQuery,
    exports,
    latest,
    exporting,
    documentsInvalidated,
    linkedDocumentsCount,
    canFile: canFileSar(sar, capabilities),
    latestFilingBlockers,
  };
}
