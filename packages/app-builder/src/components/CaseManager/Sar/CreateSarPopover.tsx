import { ShortcutButton } from '@app-builder/components/Shortcuts/ShortcutButton';
import { sarFormatLabel } from '@app-builder/models/sar';
import { useCreateSarMutation } from '@app-builder/queries/sar/create-sar';
import { useSarFormatsQuery } from '@app-builder/queries/sar/formats';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Popover, SelectV2, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

/** The case a SAR is created for, as the Create SAR popover names it. */
export type SarTargetCase = { id: string; name: string; inboxName: string };

type CreateSarPopoverProps = {
  targetCase: SarTargetCase;
  onCreated: () => void;
};

export function CreateSarPopover({ targetCase, onCreated }: CreateSarPopoverProps) {
  const { t } = useTranslation(['sar', 'common']);
  const [open, setOpen] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  const formatsQuery = useSarFormatsQuery({ enabled: open });
  const createSar = useCreateSarMutation(targetCase.id);
  const formats = (formatsQuery.data ?? []).filter((f) => f.status !== 'retired');
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const formatKey = chosenKey ?? formats.find((f) => f.status === 'active')?.key ?? formats[0]?.key ?? null;

  const format = formats.find((entry) => entry.key === formatKey);

  const start = () => {
    if (!formatKey) return;
    createSar
      .mutateAsync(formatKey)
      .then((sar) => {
        if (!sar) return;
        setOpen(false);
        onCreated();
      })
      .catch(() => toast.error(t('common:errors.unknown')));
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button data-test="sar-create" appearance="link">
          <Icon icon="plus" className="size-4" />
          <span>{t('sar:create.button')}</span>
        </Button>
      </Popover.Trigger>
      <Popover.Content
        align="end"
        sideOffset={8}
        className="w-[340px] gap-md p-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          startRef.current?.focus();
        }}
      >
        <div className="flex flex-col gap-sm">
          <Typo variant="title2">{t('sar:create.title')}</Typo>
          <p className="text-grey-secondary">
            {t('sar:create.context', { caseName: targetCase.name, inboxName: targetCase.inboxName })}
          </p>
          <span className="font-medium">{t('sar:create.format_label')}</span>
          {formatsQuery.isPending ? (
            <span className="text-grey-secondary">{t('common:loading')}</span>
          ) : formatsQuery.isError ? (
            <span className="text-red-primary">{t('common:global_error')}</span>
          ) : formats.length === 0 ? (
            <span className="text-grey-secondary">{t('sar:create.no_format')}</span>
          ) : (
            <SelectV2
              aria-label={t('sar:create.format_label')}
              placeholder={t('sar:create.format_label')}
              className="w-full"
              value={formatKey ?? ''}
              onChange={setChosenKey}
              options={formats.map((format) => ({ value: format.key, label: sarFormatLabel(format) }))}
            />
          )}
          {format ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-md gap-y-xs text-xs">
              <dt className="text-grey-secondary">{t('sar:create.destination')}</dt>
              <dd>
                {format.family.toUpperCase()} · {format.country}
              </dd>
              {format.family === 'tracfin' ? (
                <>
                  <dt className="text-grey-secondary">{t('sar:create.output')}</dt>
                  <dd>{t('sar:create.tracfin_output')}</dd>
                </>
              ) : null}
            </dl>
          ) : null}
        </div>
        <div className="flex justify-end gap-sm">
          <ShortcutButton tone="neutral" hotkeys={['Escape']} onClick={() => setOpen(false)}>
            {t('common:cancel')}
          </ShortcutButton>
          <ShortcutButton
            data-test="sar-create-submit"
            ref={startRef}
            tone="primary"
            hotkeys={['Enter']}
            disabled={!formatKey || createSar.isPending}
            onClick={start}
          >
            {t('sar:create.submit')}
          </ShortcutButton>
        </div>
      </Popover.Content>
    </Popover.Root>
  );
}
