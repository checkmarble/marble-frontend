import { isSarActionAllowed, isSarLocked, type Sar } from '@app-builder/models/sar';
import { createContext, useContext } from 'react';

/**
 * SAR capability switches, on once the backend serves them (MAR-2581). With the life cycle on, one still off shows
 * disabled as coming soon on a Pending SAR; with every switch off, the SAR tab behaves as before the life cycle.
 */
export type SarCapabilities = {
  /** Server states in the case header and SAR tab, Filed and Cancelled history, Create SAR again, Cancel with a reason. */
  lifecycle: boolean;
  /** Draft & edit reads the Fact schema instead of the Format spec. Writes keep their concrete Format paths. */
  factSchema: boolean;
  exportRecap: boolean;
  exportChecks: boolean;
  /** Mark as filed: export, receipt reference, filing date and acknowledgment of receipt. Needs `lifecycle`. */
  filing: boolean;
  /**
   * Validation: an analyst sends for review or recalls, a validator files or sends back. Off by default until the role
   * (`SAR_VALIDATE` is only a proposal) and its configuration are agreed. Needs `lifecycle`.
   */
  validation: boolean;
  /** Review & file Documents tab, attachment Facts, format limits and frozen download list. */
  documents: boolean;
  /** Two-section Structured context (Analysis and Actions) with optional Case Agent revision proposals. */
  structuredContext: boolean;
  /** Per-section Confidence ratings in Review & file, gating send and file for the acting side. */
  confidenceRatings: boolean;
  /** Draft a pre-filled Complement from a Filed SAR when no current SAR exists. Needs `lifecycle`. */
  complement: boolean;
  /**
   * Standalone pre-fill of the Inputs: live progress, a blocking-first briefing, suggested objects with their reason,
   * and Questions before the first Draft.
   */
  prefill: boolean;
  /** Case Agent chat: composer, contextual suggestions, sourced replies and changes applied only once accepted. */
  chat: boolean;
  /** Ignore Warnings on the SAR, apart from Question dismissal, and keep a Human value with a reason. */
  warningTriage: boolean;
  /** Audit trail tab and folded earlier steps: every recorded event by step, with actor, time, search and filters. */
  auditTrail: boolean;
  /** Stop a running job. Off until MAR-2570 settles what stopping keeps. */
  stopJob: boolean;
  /** Undo an answer by restoring its values and reopening the Question in one write. Off until MAR-2570. */
  questionUndo: boolean;
};

export const SAR_CAPABILITIES_OFF: SarCapabilities = {
  lifecycle: false,
  factSchema: false,
  exportRecap: false,
  exportChecks: false,
  filing: false,
  validation: false,
  documents: false,
  structuredContext: false,
  confidenceRatings: false,
  complement: false,
  prefill: false,
  chat: false,
  warningTriage: false,
  auditTrail: false,
  stopJob: false,
  questionUndo: false,
};

export const SAR_CAPABILITIES: SarCapabilities = {
  lifecycle: true,
  factSchema: true,
  exportRecap: true,
  exportChecks: false,
  filing: false,
  validation: false,
  documents: false,
  structuredContext: false,
  confidenceRatings: false,
  complement: false,
  prefill: false,
  chat: false,
  warningTriage: false,
  auditTrail: false,
  stopJob: false,
  questionUndo: false,
};

export const SarCapabilitiesContext = createContext<SarCapabilities>(SAR_CAPABILITIES);

export function useSarCapabilities(): SarCapabilities {
  return useContext(SarCapabilitiesContext);
}

export function sarReviewActions(sar: Sar, capabilities: SarCapabilities) {
  const { lifecycle, validation, filing } = capabilities;
  const canFile = lifecycle && filing && (sar.status !== 'in_review' || validation) && isSarActionAllowed(sar, 'file');
  const canSendForReview = lifecycle && validation && isSarActionAllowed(sar, 'send_for_review');
  const primary: 'file' | 'send_for_review' | null = canFile ? 'file' : canSendForReview ? 'send_for_review' : null;
  return {
    canFile,
    canSendForReview,
    canSendBack: lifecycle && validation && isSarActionAllowed(sar, 'send_back'),
    canRecall: lifecycle && validation && isSarActionAllowed(sar, 'recall'),
    primary,
  };
}

export function sarPrimaryActionLabelKey(sar: Pick<Sar, 'status'>, primary: 'file' | 'send_for_review') {
  if (primary === 'send_for_review') return 'sar:actions.send_for_review' as const;
  return sar.status === 'in_review' ? ('sar:filing.file' as const) : ('sar:filing.mark_as_filed' as const);
}

export function canDraftSarComplement(
  sar: Pick<Sar, 'status' | 'allowedActions'>,
  capabilities: SarCapabilities,
  hasCurrentSar: boolean,
): boolean {
  return (
    capabilities.lifecycle &&
    capabilities.complement &&
    sar.status === 'filed' &&
    !hasCurrentSar &&
    isSarActionAllowed(sar, 'draft_complement')
  );
}

export function sarComingSoon(sar: Pick<Sar, 'status'>, capabilities: SarCapabilities) {
  const soon = capabilities.lifecycle && !isSarLocked(sar);
  return {
    exportChecks: soon && !capabilities.exportChecks,
    filing: soon && !capabilities.filing,
    validation: soon && !capabilities.validation,
  };
}
