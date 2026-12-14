import { CaseEventType } from '@app-builder/models/cases';

export const CASE_EVENT_CATEGORIES = ['case_review_action', 'case_assignation', 'sar_related', 'others'] as const;

type CaseEventCategory = (typeof CASE_EVENT_CATEGORIES)[number];

export const CASE_EVENT_CATEGORY_TO_EVENTS_MAPPING = {
  others: [
    'case_created',
    'decision_reviewed',
    'name_updated',
    'tags_updated',
    'status_updated',
    'case_snoozed',
    'case_unsnoozed',
    'rule_snooze_created',
    'outcome_updated',
  ],
  case_assignation: ['inbox_changed', 'case_assigned'],
  sar_related: [
    'sar_created',
    'sar_deleted',
    'sar_status_changed',
    'sar_file_uploaded',
    'sar_declaration_created',
    'sar_declaration_sent_for_review',
    'sar_declaration_recalled',
    'sar_declaration_sent_back',
    'sar_declaration_filed',
    'sar_declaration_cancelled',
  ],
  case_review_action: [
    'comment_added',
    'file_added',
    'decision_reviewed',
    'entity_annotated',
    'entity_added',
    'entity_removed',
    'screening_match_reviewed',
    'screening_match_commented',
    'sanction_check_reviewed',
  ],
} as const satisfies Record<CaseEventCategory, CaseEventType[]>;

export const DEFAULT_CASE_EVENT_CATEGORIES_FILTER = ['case_review_action'] as const satisfies CaseEventCategory[];
