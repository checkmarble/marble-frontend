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
import { type SarEditorFlushResult } from '@app-builder/queries/sar/save-state';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { isRedirect } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useCallback, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Tag, type TagProps, TextArea, Typo } from 'ui-design-system';
import { useSarEditGuard } from './useSarEditGuard';

const ratingLevelLabelKey = {
  high: 'sar:ratings.level.high',
  medium: 'sar:ratings.level.medium',
  low: 'sar:ratings.level.low',
} as const satisfies Record<SarConfidenceLevel, ParseKeys<['sar']>>;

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
  const headingId = useId();
  const hasValidatorColumn =
    actingRole === 'validator' || sar.confidenceRatings.some((rating) => rating.role === 'validator');

  if (sections.length === 0) return null;

  return (
    <Card as="section" aria-labelledby={headingId} className="flex shrink-0 flex-col gap-sm p-md text-s">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <div className="flex flex-wrap items-center gap-sm">
          <Typo variant="subtitle2" as="h3" id={headingId}>
            {t('sar:ratings.title')}
          </Typo>
          {actingRole ? (
            <Tag color="grey" size="small">
              {t(roleLabelKey[actingRole])}
            </Tag>
          ) : null}
        </div>
        {progress ? (
          <Tag color={progress.complete ? 'green' : 'orange'} size="small">
            {t('sar:ratings.progress', { rated: progress.rated, total: progress.total })}
          </Tag>
        ) : null}
      </div>

      <ul className="divide-grey-border divide-y">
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
    </Card>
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
  const putRating = usePutSarConfidenceRatingMutation(sar);
  const currentRating =
    actingRole === 'validator' ? validatorRating : actingRole === 'analyst' ? analystRating : undefined;
  const [pendingLow, setPendingLow] = useState(false);
  const [noteDraft, setNoteDraft] = useState(currentRating?.rating === 'low' ? (currentRating.note ?? '') : '');
  const noteId = useId();

  const needsLowNote =
    actingRole !== null &&
    (pendingLow || (currentRating?.rating === 'low' && !isConfidenceRatingComplete(currentRating)));

  async function submitRating(level: SarConfidenceLevel, note?: string | null): Promise<boolean> {
    if (!actingRole) return false;
    try {
      const updated = await putRating.mutateAsync({
        sectionKey: section.key,
        rating: level,
        note: level === 'low' ? (note ?? null) : null,
      });
      if (!updated) return false;
      setPendingLow(false);
      if (level !== 'low') setNoteDraft('');
      return true;
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
      return false;
    }
  }

  // A Low picked but not saved yet still shows the saved rating to readiness checks: a transition
  // saves it first, or stops while its note is missing.
  const lowDraftDirty =
    pendingLow && !(currentRating?.rating === 'low' && (currentRating.note ?? '') === noteDraft.trim());
  const noteDraftRef = useRef(noteDraft);
  noteDraftRef.current = noteDraft;
  const submitRatingRef = useRef(submitRating);
  submitRatingRef.current = submitRating;
  const flushLowDraft = useCallback(async (): Promise<SarEditorFlushResult> => {
    const note = noteDraftRef.current.trim();
    if (note === '') return 'incomplete';
    return submitRatingRef.current('low', note);
  }, []);
  useSarEditGuard(lowDraftDirty, { sarId: sar.id, flush: flushLowDraft, outsideFacts: true });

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

  return (
    <li className="flex flex-col gap-xs py-sm first:pt-0 last:pb-0" data-sar-rating-section={section.key}>
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <span className="font-medium">{section.label}</span>
        <div className="flex flex-wrap items-center gap-md">
          {actingRole === 'analyst' ? (
            <RatingLevelButtons
              sectionLabel={section.label}
              roleLabel={t('sar:ratings.role.analyst')}
              activeLevel={activeLevel}
              disabled={putRating.isPending}
              onSelect={handleSelectLevel}
            />
          ) : (
            <ReadOnlyRatingBadge role="analyst" rating={analystRating} />
          )}

          {showValidator ? (
            actingRole === 'validator' ? (
              <div className="flex flex-wrap items-center gap-xs">
                <span className="text-xs text-grey-secondary">{t('sar:ratings.role.validator')}</span>
                <RatingLevelButtons
                  sectionLabel={section.label}
                  roleLabel={t('sar:ratings.role.validator')}
                  activeLevel={activeLevel}
                  disabled={putRating.isPending}
                  onSelect={handleSelectLevel}
                />
              </div>
            ) : (
              <ReadOnlyRatingBadge role="validator" rating={validatorRating} />
            )
          ) : null}
        </div>
      </div>

      {actingRole === 'validator' && analystRating?.note ? (
        <p className="text-xs text-grey-secondary" dir="auto">
          {t('sar:ratings.role_note', { role: t('sar:ratings.role.analyst'), note: analystRating.note })}
        </p>
      ) : null}

      {actingRole === 'analyst' && validatorRating?.note ? (
        <p className="text-xs text-grey-secondary" dir="auto">
          {t('sar:ratings.role_note', { role: t('sar:ratings.role.validator'), note: validatorRating.note })}
        </p>
      ) : null}

      {actingRole === null ? (
        <>
          {analystRating?.note ? (
            <p className="text-xs text-grey-secondary" dir="auto">
              {t('sar:ratings.role_note', { role: t('sar:ratings.role.analyst'), note: analystRating.note })}
            </p>
          ) : null}
          {validatorRating?.note ? (
            <p className="text-xs text-grey-secondary" dir="auto">
              {t('sar:ratings.role_note', { role: t('sar:ratings.role.validator'), note: validatorRating.note })}
            </p>
          ) : null}
        </>
      ) : null}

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
            {t(ratingLevelLabelKey[level])}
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
        <Tag color={ratingLevelColor[rating.rating]} size="small">
          {t(ratingLevelLabelKey[rating.rating])}
        </Tag>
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
