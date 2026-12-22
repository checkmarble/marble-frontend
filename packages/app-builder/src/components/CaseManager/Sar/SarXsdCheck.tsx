import { Callout } from '@app-builder/components/Callout';
import { type SarXsdCheck } from '@app-builder/models/sar';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useTranslation } from 'react-i18next';
import { Button, Tag } from 'ui-design-system';

/** Passed or failed as the backend says; a missing result reads "Not checked", never "Passed". */
export function SarXsdCheckSummary({ check }: { check: SarXsdCheck | null }) {
  const { t } = useTranslation(['sar']);
  const { exportChecks } = useSarCapabilities();
  if (!exportChecks) return null;
  if (!check) {
    return (
      <Tag color="grey" size="small" data-xsd="unchecked">
        {t('sar:xsd.unchecked')}
      </Tag>
    );
  }
  return check.status === 'passed' ? (
    <Tag color="green" size="small" data-xsd="passed">
      {t('sar:xsd.passed')}
    </Tag>
  ) : (
    <Tag color="red" size="small" data-xsd="failed">
      {t('sar:xsd.failed', { count: check.errors.length })}
    </Tag>
  );
}

export function SarXsdCheckPanel({
  check,
  onFixPath,
}: {
  check: SarXsdCheck | null;
  onFixPath?: (path: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  if (!check) {
    return (
      <Callout className="shrink-0" color="grey" icon="lightbulb" bordered role="status">
        {t('sar:xsd.unchecked_hint')}
      </Callout>
    );
  }
  if (check.status === 'passed') {
    return (
      <Callout className="shrink-0" color="purple" icon="tick" iconColor="purple" bordered role="status">
        {t('sar:xsd.passed_hint')}
      </Callout>
    );
  }
  return (
    <Callout className="shrink-0" color="red" icon="error" iconColor="red" bordered align="start" role="alert">
      <div className="flex flex-col gap-xs">
        <span className="font-medium">{t('sar:xsd.failed_hint')}</span>
        <ul className="flex flex-col gap-2xs">
          {check.errors.map((error, index) => (
            <li key={`${index}-${error.message}`} className="flex flex-wrap items-center gap-sm text-xs">
              {error.line !== null ? (
                <span className="text-grey-secondary font-mono">{t('sar:xsd.line', { line: error.line })}</span>
              ) : null}
              {error.path ? <span className="text-grey-secondary font-mono">{error.path}</span> : null}
              <span dir="auto">{error.message}</span>
              {error.path && onFixPath ? (
                <Button
                  variant="secondary"
                  appearance="link"
                  size="small"
                  onClick={() => (error.path ? onFixPath(error.path) : undefined)}
                >
                  {t('sar:export.blocked.fix')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </Callout>
  );
}
