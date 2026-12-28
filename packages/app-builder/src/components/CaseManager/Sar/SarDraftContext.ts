import { type Sar, type SarObjectRef, type SarQuestion } from '@app-builder/models/sar';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { createContext, useContext } from 'react';

export type SarDraftIssueFilter = 'all' | 'blocking' | 'warnings';

export type SarDraftActions = {
  schema: SarSchema;
  sar: Sar;
  readOnly: boolean;
  reviewPaths: ReadonlySet<string> | null;
  issueFilter: SarDraftIssueFilter;
  /** The value each field had before this session's last edit or reject of it, for Undo. */
  history: ReadonlyMap<string, string>;
  /** Incremented on explicit reject/undo so field editors reset local edits without losing unrelated drafts. */
  resetCounts: ReadonlyMap<string, number>;
  isSaved: (path: string, value: string) => boolean;
  write: (writes: SarFieldWrite[]) => Promise<boolean>;
  accept: (paths: string[]) => Promise<boolean>;
  reject: (paths: string[]) => Promise<boolean>;
  undo: (paths: string[]) => Promise<boolean>;
  addItem: (container: string) => Promise<boolean>;
  /** Adds an item to a repeatable field and writes its value (with optional paired writes in one request). */
  addValue: (container: string, value: string, extraWrites?: SarFieldWrite[]) => Promise<boolean>;
  /** Creates one item per value and writes the values and extra writes in one all-or-nothing request. */
  addValues: (container: string, values: string[], extraWrites?: SarFieldWrite[]) => Promise<boolean>;
  removeItem: (item: string) => Promise<boolean>;
  removeValues: (items: string[]) => Promise<boolean>;
  dropFailedAdd: (container: string, value: string) => void;
  dropFailedWrites: (paths: string[]) => void;
  /** The Questions the todos refer to, by id; missing while they load. */
  questions: ReadonlyMap<string, SarQuestion>;
  chooseOption: (questionId: string, optionIndex: number) => Promise<void>;
  jumpTo: (path: string) => void;
  focusField: (path: string) => void;
  preview: (object: SarObjectRef) => void;
  activeField: string | null;
  setActiveField: (path: string) => void;
  selectedFields: ReadonlySet<string>;
  collapsed: ReadonlySet<string>;
  setNodeOpen: (path: string, open: boolean) => void;
};

export const SarDraftContext = createContext<SarDraftActions | null>(null);

export function useSarDraft(): SarDraftActions {
  const actions = useContext(SarDraftContext);
  if (!actions) throw new Error('useSarDraft must be used inside SarDraftContext');
  return actions;
}

export function sarDraftDomId(path: string): string {
  return `sar-node-${path}`;
}

export function sarDraftInputDomId(path: string): string {
  return `sar-draft-input-${path}`;
}

export function sarDraftPrecisionDomId(path: string): string {
  return `sar-draft-precision-${path}`;
}
