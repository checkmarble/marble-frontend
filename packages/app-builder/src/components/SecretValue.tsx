import { useGetCopyToClipboard } from '@app-builder/utils/use-get-copy-to-clipboard';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'ui-design-system';
import { Icon } from 'ui-icons';

interface SecretValueProps {
  value: string;
  alwaysVisible?: boolean;
  className?: string;
}

export function SecretValue({ value, alwaysVisible, className }: SecretValueProps) {
  const [show, setShow] = React.useState(false);
  const visible = alwaysVisible || show;

  const { t } = useTranslation(['common']);
  const getCopyToClipboardProps = useGetCopyToClipboard();

  return (
    <div className="flex min-w-0 items-center gap-sm">
      {!alwaysVisible ? (
        <button className="shrink-0" onClick={() => setShow((prev) => !prev)}>
          <Icon icon={visible ? 'visibility' : 'visibility_off'} className="size-4" />
          <span className="sr-only">{visible ? t('common:hide') : t('common:show')}</span>
        </button>
      ) : null}
      <span className={cn('truncate font-mono text-xs', className)}>
        {visible ? value : '••••••••••••••••••••••••'}
      </span>
      {visible ? (
        <button className="shrink-0" {...getCopyToClipboardProps(value, { secret: true })}>
          <Icon icon="copy" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
