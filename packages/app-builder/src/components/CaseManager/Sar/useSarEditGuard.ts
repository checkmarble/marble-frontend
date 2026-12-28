import { registerSarEditor, type SarEditorFlushResult } from '@app-builder/queries/sar/save-state';
import { useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect, useId, useLayoutEffect, useRef } from 'react';
import { SarDraftContext } from './SarDraftContext';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

type SarEditGuardOptions = {
  sarId?: string;
  flush?: () => Promise<SarEditorFlushResult>;
  onDiscard?: (discarded: ReadonlySet<string>) => void;
  outsideFacts?: boolean;
};

/**
 * Registers local unsaved edits for the active SAR so export, re-check, and navigation
 * guards prevent dropping typed input.
 */
export function useSarEditGuard(dirty: boolean, options?: SarEditGuardOptions): void {
  const queryClient = useQueryClient();
  const draftContext = useContext(SarDraftContext);
  const sarId = options?.sarId ?? draftContext?.sar.id ?? null;
  const editorId = useId();

  const flushRef = useRef(options?.flush);
  flushRef.current = options?.flush;
  const onDiscardRef = useRef(options?.onDiscard);
  onDiscardRef.current = options?.onDiscard;
  const hasFlush = options?.flush !== undefined;
  const outsideFacts = options?.outsideFacts ?? false;

  useIsomorphicLayoutEffect(() => {
    if (!sarId) return;
    if (!dirty && !hasFlush) return;
    return registerSarEditor(queryClient, sarId, {
      id: editorId,
      dirty,
      flush: hasFlush ? () => flushRef.current?.() ?? Promise.resolve(true) : undefined,
      onDiscard: (discarded) => onDiscardRef.current?.(discarded),
      outsideFacts,
    });
  }, [dirty, editorId, hasFlush, outsideFacts, queryClient, sarId]);
}
