import { type Sar, type SarObjectRef, type SarQuestion } from '@app-builder/models/sar';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { createContext, useContext } from 'react';

export type SarDraftActions = {
  schema: SarSchema;
  sar: Sar;
  readOnly: boolean;
  toReviewOnly: boolean;
  /** The value each field had before this session's last edit or reject of it, for Undo. */
  history: ReadonlyMap<string, string>;
  write: (writes: SarFieldWrite[]) => Promise<void>;
  accept: (paths: string[]) => Promise<void>;
  reject: (paths: string[]) => Promise<void>;
  undo: (paths: string[]) => Promise<void>;
  addItem: (container: string) => Promise<void>;
  /** Adds an item to a repeatable field and writes its value. */
  addValue: (container: string, value: string) => Promise<void>;
  removeItem: (item: string) => Promise<void>;
  /** The Questions the todos refer to, by id; missing while they load. */
  questions: ReadonlyMap<string, SarQuestion>;
  chooseOption: (questionId: string, optionIndex: number) => Promise<void>;
  jumpTo: (path: string) => void;
  focusField: (path: string) => void;
  preview: (object: SarObjectRef) => void;
  activeField: string | null;
  setActiveField: (path: string) => void;
  selectedFields: ReadonlySet<string>;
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
