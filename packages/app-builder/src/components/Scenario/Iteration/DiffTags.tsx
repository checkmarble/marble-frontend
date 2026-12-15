import { type ScenarioIterationSummaryWithType } from '@app-builder/models/scenario/iteration';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, type TagProps } from 'ui-design-system';

export type ChangeTone = 'added' | 'modified' | 'removed' | 'neutral' | 'group';

const toneColor = {
  added: 'green',
  modified: 'blue',
  removed: 'red',
  neutral: 'grey',
  group: 'purple',
} as const satisfies Record<ChangeTone, TagProps['color']>;

/** A change status ("2 added"), an attribute ("Score +20") or, small, an iteration name. */
export function DiffTag({
  tone,
  size = 'small',
  children,
}: {
  tone: ChangeTone;
  size?: 'xs' | 'small';
  children: ReactNode;
}) {
  return (
    <Tag size={size} color={toneColor[tone]}>
      {children}
    </Tag>
  );
}

/** Names an iteration: "Draft", or its version number with a "Live" tag when it is live. */
export function IterationTags({
  iteration,
}: {
  iteration: Pick<ScenarioIterationSummaryWithType, 'version' | 'type'>;
}) {
  const { t } = useTranslation(['scenarios']);
  if (iteration.version === null) {
    return (
      <DiffTag tone="modified" size="xs">
        <span className="capitalize">{t('scenarios:draft')}</span>
      </DiffTag>
    );
  }
  return (
    <span className="inline-flex items-center gap-xs">
      <DiffTag tone="group" size="xs">{`v${iteration.version}`}</DiffTag>
      {iteration.type === 'live version' ? (
        <DiffTag tone="added" size="xs">
          <span className="capitalize">{t('scenarios:live')}</span>
        </DiffTag>
      ) : null}
    </span>
  );
}
