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
};

export const SAR_CAPABILITIES_OFF: SarCapabilities = {
  lifecycle: false,
  factSchema: false,
  exportRecap: false,
  exportChecks: false,
  filing: false,
  validation: false,
};

export const SAR_CAPABILITIES: SarCapabilities = {
  lifecycle: true,
  factSchema: true,
  exportRecap: true,
  exportChecks: false,
  filing: false,
  validation: false,
};

export const SarCapabilitiesContext = createContext<SarCapabilities>(SAR_CAPABILITIES);

export function useSarCapabilities(): SarCapabilities {
  return useContext(SarCapabilitiesContext);
}

export function sarReviewActions(sar: Sar, capabilities: SarCapabilities) {
  const { lifecycle, validation, filing } = capabilities;
  const canFile = lifecycle && filing && (sar.status !== 'in_review' || validation) && isSarActionAllowed(sar, 'file');
  const canSendForReview = lifecycle && validation && isSarActionAllowed(sar, 'send_for_review');
  const primary = canFile ? 'file' : canSendForReview ? 'send_for_review' : null;
  return {
    canFile,
    canSendForReview,
    canSendBack: lifecycle && validation && isSarActionAllowed(sar, 'send_back'),
    canRecall: lifecycle && validation && isSarActionAllowed(sar, 'recall'),
    primary,
  };
}

export function sarComingSoon(sar: Pick<Sar, 'status'>, capabilities: SarCapabilities) {
  const soon = capabilities.lifecycle && !isSarLocked(sar);
  return {
    exportChecks: soon && !capabilities.exportChecks,
    filing: soon && !capabilities.filing,
    validation: soon && !capabilities.validation,
  };
}
