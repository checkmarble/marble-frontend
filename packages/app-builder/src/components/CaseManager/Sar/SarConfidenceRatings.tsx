import { Callout } from '@app-builder/components/Callout';
import { type Sar } from '@app-builder/models/sar';
import {
  actingConfidenceRatingRole,
  groupSarRatingsBySection,
  isConfidenceRatingComplete,
  SAR_CONFIDENCE_LEVELS,
  type SarConfidenceLevel,
  type SarConfidenceRating,
  type SarConfidenceRatingRole,
  type SarConfidenceRatingsProgress,
  type SarRatingSection,
} from '@app-builder/models/sar-ratings';
import { usePutSarConfidenceRatingMutation } from '@app-builder/queries/sar/ratings';
import { useSarAction } from '@app-builder/queries/sar/sar-write';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { type ParseKeys } from 'i18next';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, cn, Tag, type TagProps, TextArea } from 'ui-design-system';
import { SarCollapsible } from './SarCollapsible';
import { sarConfidenceLabelKey } from './SarShared';
import { useSarEditGuard } from './useSarEditGuard';

const ratingLevelColor = {
  high: 'green',
  medium: 'orange',
  low: 'red',
} as const satisfies Record<SarConfidenceLevel, TagProps['color']>;

const roleLabelKey = {
  analyst: 'sar:ratings.role.analyst',
  validator: 'sar:ratings.role.validator',
} as const satisfies Record<SarConfidenceRatingRole, ParseKeys<['sar']>>;

export function SarConfidenceRatingsPanel({
  sar,
  sections,
  progress,
}: {
  sar: Sar;
  sections: readonly SarRatingSection[];
  progress: SarConfidenceRatingsProgress | null;
}) {
  const { t } = useTranslation(['sar']);
  const capabilities = useSarCapabilities();
  const actingRole = actingConfidenceRatingRole(sar, capabilities);
  const bySection = groupSarRatingsBySection(sar.confidenceRatings);
  const [open, setOpen] = useState(false);
  const hasValidatorColumn =
    actingRole === 'validator' || sar.confidenceRatings.some((rating) => rating.role === 'validator');

  if (sections.length === 0) return null;

  return (
    <SarCollapsible
      variant="default"
      sticky
      as="section"
      ariaLabel={t('sar:ratings.title')}
      open={open}
      onOpenChange={setOpen}
      title={t('sar:ratings.title')}
      titleAs="h3"
      headerMeta={
        actingRole ? (
          <Tag color="grey" size="small">
            {t(roleLabelKey[actingRole])}
          </Tag>
        ) : null
      }
      headerActions={
        progress ? (
          <Tag color={progress.complete ? 'green' : 'orange'} size="small">
            {t('sar:ratings.progress', { rated: progress.rated, total: progress.total })}
          </Tag>
        ) : null
      }
    >
      <ul className="divide-grey-border divide-y text-s">
        {sections.map((section) => {
          const pair = bySection[section.key] ?? {};
          return (
            <SarSectionRatingRow
              key={section.key}
              sar={sar}
              section={section}
              analystRating={pair.analyst}
              validatorRating={pair.validator}
              actingRole={actingRole}
              showValidator={hasValidatorColumn}
            />
          );
        })}
      </ul>
    </SarCollapsible>
  );
}

function SarSectionRatingRow({
  sar,
  section,
  analystRating,
  validatorRating,
  actingRole,
  showValidator,
}: {
  sar: Sar;
  section: SarRatingSection;
  analystRating?: SarConfidenceRating;
  validatorRating?: SarConfidenceRating;
  actingRole: SarConfidenceRatingRole | null;
  showValidator: boolean;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const runAction = useSarAction();
  const putRating = usePutSarConfidenceRatingMutation(sar);
  const ratings = { analyst: analystRating, validator: validatorRating };
  const currentRating = actingRole ? ratings[actingRole] : undefined;
  const [pendingLow, setPendingLow] = useState(false);
  const [noteDraft, setNoteDraft] = useState(currentRating?.rating === 'low' ? (currentRating.note ?? '') : '');
  const noteId = useId();

  const needsLowNote =
    actingRole !== null &&
    (pendingLow || (currentRating?.rating === 'low' && !isConfidenceRatingComplete(currentRating)));

  async function submitRating(level: SarConfidenceLevel, note?: string | null): Promise<boolean> {
    if (!actingRole) return false;
    const updated = await runAction(() =>
      putRating.mutateAsync({
        sectionKey: section.key,
        rating: level,
        note: level === 'low' ? (note ?? null) : null,
      }),
    );
    if (!updated) return false;
    setPendingLow(false);
    if (level !== 'low') setNoteDraft('');
    return true;
  }

  // A Low picked but not saved yet still shows the saved rating to readiness checks: a transition
  // saves it first, or stops while its note is missing.
  const lowDraftDirty =
    pendingLow && !(currentRating?.rating === 'low' && (currentRating.note ?? '') === noteDraft.trim());
  useSarEditGuard(lowDraftDirty, {
    sarId: sar.id,
    flush: async () => {
      const note = noteDraft.trim();
      return note === '' ? 'incomplete' : submitRating('low', note);
    },
    outsideFacts: true,
  });

  function handleSelectLevel(level: SarConfidenceLevel) {
    if (!actingRole || putRating.isPending) return;
    if (level === 'low') {
      setPendingLow(true);
      if (!noteDraft && currentRating?.rating === 'low' && currentRating.note) {
        setNoteDraft(currentRating.note);
      }
      return;
    }
    setPendingLow(false);
    void submitRating(level);
  }

  const activeLevel: SarConfidenceLevel | null = pendingLow ? 'low' : (currentRating?.rating ?? null);
  const noteMissing = noteDraft.trim() === '';
  const visibleRoles: readonly SarConfidenceRatingRole[] = showValidator ? ['analyst', 'validator'] : ['analyst'];

  return (
    <li className="flex flex-col gap-xs py-sm first:pt-0 last:pb-0" data-sar-rating-section={section.key}>
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <span className="flex flex-wrap items-center gap-xs">
          <span className="font-medium">{section.label}</span>
          {currentRating?.outdated ? (
            <Tag color="orange" size="small">
              {t('sar:ratings.outdated')}
            </Tag>
          ) : null}
        </span>
        <div className="flex flex-wrap items-center gap-md">
          {visibleRoles.map((role) =>
            actingRole === role ? (
              <div key={role} className="flex flex-wrap items-center gap-xs">
                {role === 'validator' ? (
                  <span className="text-xs text-grey-secondary">{t(roleLabelKey[role])}</span>
                ) : null}
                <RatingLevelButtons
                  sectionLabel={section.label}
                  roleLabel={t(roleLabelKey[role])}
                  activeLevel={activeLevel}
                  disabled={putRating.isPending}
                  onSelect={handleSelectLevel}
                />
              </div>
            ) : (
              <ReadOnlyRatingBadge key={role} role={role} rating={ratings[role]} />
            ),
          )}
        </div>
      </div>

      {(['analyst', 'validator'] as const).map((role) => {
        const note = role !== actingRole ? ratings[role]?.note : null;
        return note ? (
          <p key={role} className="text-xs text-grey-secondary" dir="auto">
            {t('sar:ratings.role_note', { role: t(roleLabelKey[role]), note })}
          </p>
        ) : null;
      })}

      {actingRole !== null && !needsLowNote && currentRating?.rating === 'low' && currentRating.note ? (
        <div className="flex flex-wrap items-center justify-between gap-xs text-xs text-grey-secondary">
          <span dir="auto">{currentRating.note}</span>
          <Button
            size="small"
            variant="secondary"
            appearance="link"
            onClick={() => {
              setNoteDraft(currentRating.note ?? '');
              setPendingLow(true);
            }}
          >
            {t('sar:ratings.edit_note')}
          </Button>
        </div>
      ) : null}

      {needsLowNote ? (
        <form
          className="bg-grey-background-light flex flex-col gap-xs rounded-md p-sm"
          onSubmit={(event) => {
            event.preventDefault();
            if (!noteMissing) void submitRating('low', noteDraft.trim());
          }}
        >
          <label htmlFor={noteId} className="text-xs font-medium text-grey-primary">
            {t('sar:ratings.low_note_label', { section: section.label })}
          </label>
          <TextArea
            id={noteId}
            rows={2}
            maxLength={2000}
            required
            placeholder={t('sar:ratings.low_note_placeholder')}
            value={noteDraft}
            disabled={putRating.isPending}
            onChange={(event) => setNoteDraft(event.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-xs">
            <span className="text-xs text-red-primary">{noteMissing ? t('sar:ratings.low_note_required') : ''}</span>
            <div className="flex items-center gap-xs">
              <Button
                type="button"
                size="small"
                variant="secondary"
                disabled={putRating.isPending}
                onClick={() => {
                  setPendingLow(false);
                  setNoteDraft(currentRating?.rating === 'low' ? (currentRating.note ?? '') : '');
                }}
              >
                {t('common:cancel')}
              </Button>
              <Button type="submit" size="small" variant="primary" disabled={noteMissing || putRating.isPending}>
                {t('sar:ratings.save_low')}
              </Button>
            </div>
          </div>
        </form>
      ) : null}
    </li>
  );
}

function RatingLevelButtons({
  sectionLabel,
  roleLabel,
  activeLevel,
  disabled,
  onSelect,
}: {
  sectionLabel: string;
  roleLabel: string;
  activeLevel: SarConfidenceLevel | null;
  disabled: boolean;
  onSelect: (level: SarConfidenceLevel) => void;
}) {
  const { t } = useTranslation(['sar']);
  return (
    <div
      role="group"
      aria-label={t('sar:ratings.section_group', { section: sectionLabel, role: roleLabel })}
      className="flex items-center gap-xs"
    >
      {SAR_CONFIDENCE_LEVELS.map((level) => {
        const selected = activeLevel === level;
        return (
          <Button
            key={level}
            type="button"
            size="small"
            variant={selected ? 'primary' : 'secondary'}
            appearance={selected ? 'filled' : 'stroked'}
            aria-pressed={selected}
            disabled={disabled}
            className={cn(selected && level === 'low' && 'bg-red-primary border-red-primary')}
            onClick={() => onSelect(level)}
          >
            {t(sarConfidenceLabelKey[level])}
          </Button>
        );
      })}
    </div>
  );
}

function ReadOnlyRatingBadge({ role, rating }: { role: SarConfidenceRatingRole; rating?: SarConfidenceRating }) {
  const { t } = useTranslation(['sar']);
  return (
    <span className="flex items-center gap-xs text-xs">
      <span className="text-grey-secondary">{t(roleLabelKey[role])}</span>
      {rating ? (
        <>
          <Tag color={ratingLevelColor[rating.rating]} size="small">
            {t(sarConfidenceLabelKey[rating.rating])}
          </Tag>
          {rating.outdated ? (
            <Tag color="orange" size="small">
              {t('sar:ratings.outdated')}
            </Tag>
          ) : null}
        </>
      ) : (
        <Tag color="grey" size="small">
          {t('sar:ratings.unrated')}
        </Tag>
      )}
    </span>
  );
}

export function SarConfidenceBlockersCallout({
  id,
  progress,
}: {
  id?: string;
  progress: SarConfidenceRatingsProgress;
}) {
  const { t } = useTranslation(['sar']);
  if (progress.complete) return null;
  return (
    <Callout
      id={id}
      role="status"
      color="orange"
      icon="lock"
      iconColor="orange"
      bordered
      align="start"
      className="shrink-0"
    >
      <div className="flex flex-col gap-2xs">
        <span className="font-medium">
          {t('sar:ratings.blocked_summary', { rated: progress.rated, total: progress.total })}
        </span>
        {progress.missingSections.length > 0 ? (
          <p className="text-xs">
            {t('sar:ratings.blocked_missing', {
              sections: progress.missingSections.map((section) => section.label).join(', '),
            })}
          </p>
        ) : null}
        {progress.outdatedSections.length > 0 ? (
          <p className="text-xs">
            {t('sar:ratings.blocked_outdated', {
              sections: progress.outdatedSections.map((section) => section.label).join(', '),
            })}
          </p>
        ) : null}
        {progress.missingNoteSections.length > 0 ? (
          <p className="text-xs">
            {t('sar:ratings.blocked_low_note', {
              sections: progress.missingNoteSections.map((section) => section.label).join(', '),
            })}
          </p>
        ) : null}
      </div>
    </Callout>
  );
}
