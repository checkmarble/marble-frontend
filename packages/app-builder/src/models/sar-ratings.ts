import { type SarCapabilities } from '@app-builder/services/sar-capabilities';
import { exhaustiveUnionList } from '@app-builder/utils/types';
import {
  type SarConfidenceLevelDto,
  type SarConfidenceRatingDto,
  type SarConfidenceRatingRoleDto,
  type SarRatingSectionDto,
} from 'marble-api';
import { type Sar } from './sar';
import { type SarSchema } from './sar-schema';

export type SarConfidenceLevel = SarConfidenceLevelDto;
export const SAR_CONFIDENCE_LEVELS = exhaustiveUnionList<SarConfidenceLevel>()(['high', 'medium', 'low']);

export type SarConfidenceRatingRole = SarConfidenceRatingRoleDto;

export type SarConfidenceRating = {
  sectionKey: string;
  role: SarConfidenceRatingRole;
  userId: string;
  rating: SarConfidenceLevel;
  note: string | null;
  updatedAt: string;
  /** The section changed since it was rated: the rating no longer counts and the section must be rated again. */
  outdated: boolean;
};

export type SarRatingSection = {
  key: string;
  label: string;
};

export function adaptSarConfidenceRating(dto: SarConfidenceRatingDto): SarConfidenceRating {
  return {
    sectionKey: dto.section_key,
    role: dto.role,
    userId: dto.user_id,
    rating: dto.rating,
    note: dto.note?.trim() || null,
    updatedAt: dto.updated_at,
    outdated: dto.outdated,
  };
}

export function adaptSarRatingSection(dto: SarRatingSectionDto): SarRatingSection {
  return { key: dto.key, label: dto.label };
}

export function isConfidenceRatingComplete(rating: Pick<SarConfidenceRating, 'rating' | 'note'> | undefined): boolean {
  if (!rating) return false;
  if (rating.rating === 'low') return (rating.note?.trim().length ?? 0) > 0;
  return true;
}

/** Acting side allowed to rate sections on this SAR; null when the current view is read-only. */
export function actingConfidenceRatingRole(
  sar: Pick<Sar, 'status' | 'allowedActions'>,
  capabilities: Pick<SarCapabilities, 'confidenceRatings' | 'validation'>,
): SarConfidenceRatingRole | null {
  if (!capabilities.confidenceRatings) return null;
  if (sar.status === 'filed' || sar.status === 'cancelled') return null;
  if (sar.status === 'in_review') {
    if (!capabilities.validation) return null;
    const actions = sar.allowedActions ?? [];
    return actions.includes('file') || actions.includes('send_back') ? 'validator' : null;
  }
  return 'analyst';
}

export function sarRatableSections(
  sar: Pick<Sar, 'ratingSections'>,
  schema: SarSchema | undefined,
): SarRatingSection[] {
  if (sar.ratingSections && sar.ratingSections.length > 0) return sar.ratingSections;
  if (!schema) return [];
  return schema.sections
    .filter((section) => section.exported)
    .map((section) => ({ key: section.name, label: section.label }));
}

type SarSectionRatingsPair = {
  analyst?: SarConfidenceRating;
  validator?: SarConfidenceRating;
};

export function groupSarRatingsBySection(
  ratings: readonly SarConfidenceRating[],
): Record<string, SarSectionRatingsPair> {
  const grouped: Record<string, SarSectionRatingsPair> = {};
  for (const rating of ratings) {
    const entry = grouped[rating.sectionKey] ?? {};
    entry[rating.role] = rating;
    grouped[rating.sectionKey] = entry;
  }
  return grouped;
}

export type SarConfidenceRatingsProgress = {
  rated: number;
  total: number;
  complete: boolean;
  missingSections: SarRatingSection[];
  outdatedSections: SarRatingSection[];
  missingNoteSections: SarRatingSection[];
};

export function sarConfidenceRatingsProgress({
  sections,
  ratings,
  role,
}: {
  sections: readonly SarRatingSection[];
  ratings: readonly SarConfidenceRating[];
  role: SarConfidenceRatingRole;
}): SarConfidenceRatingsProgress {
  const bySection = groupSarRatingsBySection(ratings);
  const missingSections: SarRatingSection[] = [];
  const outdatedSections: SarRatingSection[] = [];
  const missingNoteSections: SarRatingSection[] = [];
  let rated = 0;

  for (const section of sections) {
    const entry = bySection[section.key]?.[role];
    if (!entry) {
      missingSections.push(section);
    } else if (entry.outdated) {
      outdatedSections.push(section);
    } else if (!isConfidenceRatingComplete(entry)) {
      missingNoteSections.push(section);
    } else {
      rated += 1;
    }
  }

  return {
    rated,
    total: sections.length,
    complete: sections.length > 0 && rated === sections.length,
    missingSections,
    outdatedSections,
    missingNoteSections,
  };
}
