import { type GenerateDraftBlocker } from '@app-builder/models/sar';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { match } from 'ts-pattern';
import { Icon } from 'ui-icons';

export function SarGenerateBlockers({
  blockers,
  canEditFormatParameters,
}: {
  blockers: GenerateDraftBlocker[];
  canEditFormatParameters: boolean;
}) {
  const { t } = useTranslation(['sar']);
  if (blockers.length === 0) return null;
  return (
    <ul aria-label={t('sar:inputs.blockers.label')} className="flex flex-col gap-xs text-s text-grey-secondary">
      {blockers.map((blocker) => (
        <li key={blocker.reason} className="flex items-center gap-xs">
          <Icon icon="warning" className="size-3.5 shrink-0 text-orange-primary" aria-hidden />
          <span>
            {match(blocker)
              .with({ reason: 'ai_unavailable' }, () => t('sar:refusal.sar_ai_unavailable'))
              .with({ reason: 'nothing_selected' }, () => t('sar:inputs.blockers.nothing_selected'))
              .with({ reason: 'analysis_empty' }, () => t('sar:inputs.blockers.analysis_empty'))
              .with({ reason: 'format_parameters_incomplete' }, () =>
                canEditFormatParameters ? (
                  <>
                    {t('sar:inputs.blockers.format_parameters_incomplete')}{' '}
                    <Link to="/settings/sar" className="text-purple-primary underline">
                      {t('sar:inputs.blockers.format_parameters_link')}
                    </Link>
                  </>
                ) : (
                  t('sar:inputs.blockers.format_parameters_incomplete_ask_admin')
                ),
              )
              .with({ reason: 'blocking_questions' }, ({ count }) =>
                t('sar:inputs.blockers.blocking_questions', { count }),
              )
              .exhaustive()}
          </span>
        </li>
      ))}
    </ul>
  );
}
