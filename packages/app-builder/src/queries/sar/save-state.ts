import { isSarLocked, type Sar } from '@app-builder/models/sar';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { type MutationFilters, type QueryClient, useIsMutating, useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import { useCallback, useSyncExternalStore } from 'react';
import { sarQueryKey } from './sar';

const SAR_DRAFT_SCOPE_PREFIX = 'sar-draft-';

export function sarDraftWriteScopeId(sarId: string): string {
  return `${SAR_DRAFT_SCOPE_PREFIX}${sarId}`;
}

type SarSaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'unsaved';

type SarSaveSnapshot = {
  status: SarSaveStatus;
  inFlightCount: number;
  dirtyCount: number;
  failedCount: number;
  hasUnsavedChanges: boolean;
  canRetry: boolean;
  lastSavedAt: number | null;
};

type SarFlushResult =
  | { ok: true }
  | { ok: false; reason: 'save_failed'; threw?: boolean }
  | { ok: false; reason: 'unsaved_edits' };

type FailedWriteEntry = {
  key: string;
  retry: () => Promise<boolean>;
};

/** `incomplete`: the editor holds an edit that cannot be saved yet, such as an empty required precision. */
export type SarEditorFlushResult = boolean | 'incomplete';

type RegisteredEditor = {
  id: string;
  dirty: boolean;
  flush?: () => Promise<SarEditorFlushResult>;
  /** `discarded` holds the paths of field writes and the keys of any other write. */
  onDiscard?: (discarded: ReadonlySet<string>) => void;
  /** Mounted outside the Facts tree, so filtering or collapsing Facts cannot unmount it. */
  outsideFacts?: boolean;
};

type SarSaveChannel = {
  sarId: string;
  queryClient: QueryClient;
  running: number;
  failedWrites: Map<string, FailedWriteEntry>;
  editors: Map<string, RegisteredEditor>;
  flushingCount: number;
  lastSavedAt: number | null;
  listeners: Set<() => void>;
  snapshot: SarSaveSnapshot;
};

const EMPTY_SNAPSHOT: SarSaveSnapshot = Object.freeze({
  status: 'idle',
  inFlightCount: 0,
  dirtyCount: 0,
  failedCount: 0,
  hasUnsavedChanges: false,
  canRetry: false,
  lastSavedAt: null,
});

const storesByClient = new WeakMap<QueryClient, Map<string, SarSaveChannel>>();

function isLocked(client: QueryClient, sarId: string) {
  const sar = client.getQueryData<Sar>(sarQueryKey(sarId));
  return sar !== undefined && isSarLocked(sar);
}

function getClientStore(queryClient: QueryClient): Map<string, SarSaveChannel> {
  let store = storesByClient.get(queryClient);
  if (!store) {
    store = new Map();
    storesByClient.set(queryClient, store);
    queryClient.getQueryCache().subscribe((event) => {
      const [domain, resource, id] = event.query.queryKey;
      if (domain !== 'sar' || resource !== 'declaration' || typeof id !== 'string') return;
      if (event.type === 'removed') store?.delete(id);
      if (event.type === 'updated' && event.action.type === 'success' && isLocked(queryClient, id)) {
        clearAllSarFailedWrites(queryClient, id);
      }
    });
    queryClient.getMutationCache().subscribe((event) => {
      const scopeId = event.mutation?.options.scope?.id;
      if (!scopeId || !scopeId.startsWith(SAR_DRAFT_SCOPE_PREFIX)) return;
      const sarId = scopeId.slice(SAR_DRAFT_SCOPE_PREFIX.length);
      const channel = store?.get(sarId);
      if (channel) emit(channel);
    });
  }
  return store;
}

function getChannel(queryClient: QueryClient, sarId: string): SarSaveChannel {
  const store = getClientStore(queryClient);
  let channel = store.get(sarId);
  if (!channel) {
    channel = {
      sarId,
      queryClient,
      running: 0,
      failedWrites: new Map(),
      editors: new Map(),
      flushingCount: 0,
      lastSavedAt: null,
      listeners: new Set(),
      snapshot: EMPTY_SNAPSHOT,
    };
    store.set(sarId, channel);
  }
  return channel;
}

function peekChannel(queryClient: QueryClient, sarId: string): SarSaveChannel | undefined {
  return storesByClient.get(queryClient)?.get(sarId);
}

function countPendingScopedMutations(queryClient: QueryClient, sarId: string): number {
  const scopeId = sarDraftWriteScopeId(sarId);
  return queryClient.isMutating({ predicate: (mutation) => mutation.options.scope?.id === scopeId });
}

function countDirtyEditors(channel: SarSaveChannel): number {
  let count = 0;
  for (const editor of channel.editors.values()) {
    if (editor.dirty) count += 1;
  }
  return count;
}

function computeSnapshot(channel: SarSaveChannel): SarSaveSnapshot {
  const pendingMutations = countPendingScopedMutations(channel.queryClient, channel.sarId);
  const inFlightCount = Math.max(channel.running, pendingMutations);
  const dirtyCount = countDirtyEditors(channel);
  const failedCount = channel.failedWrites.size;
  const isBusy = inFlightCount > 0 || channel.flushingCount > 0;
  const status: SarSaveStatus = isBusy
    ? 'saving'
    : failedCount > 0
      ? 'error'
      : dirtyCount > 0
        ? 'unsaved'
        : channel.lastSavedAt !== null
          ? 'saved'
          : 'idle';

  return Object.freeze({
    status,
    inFlightCount,
    dirtyCount,
    failedCount,
    hasUnsavedChanges: isBusy || dirtyCount > 0 || failedCount > 0,
    canRetry: failedCount > 0,
    lastSavedAt: channel.lastSavedAt,
  });
}

function emit(channel: SarSaveChannel): void {
  const next = computeSnapshot(channel);
  const prev = channel.snapshot;
  if (
    prev.status === next.status &&
    prev.inFlightCount === next.inFlightCount &&
    prev.dirtyCount === next.dirtyCount &&
    prev.failedCount === next.failedCount &&
    prev.hasUnsavedChanges === next.hasUnsavedChanges &&
    prev.canRetry === next.canRetry &&
    prev.lastSavedAt === next.lastSavedAt
  ) {
    return;
  }
  channel.snapshot = next;
  for (const listener of channel.listeners) {
    listener();
  }
}

export function getSarSaveSnapshot(queryClient: QueryClient, sarId: string): SarSaveSnapshot {
  const channel = peekChannel(queryClient, sarId);
  if (channel) return channel.snapshot;
  const pendingMutations = countPendingScopedMutations(queryClient, sarId);
  if (pendingMutations === 0) return EMPTY_SNAPSHOT;
  // Cache the snapshot so useSyncExternalStore sees a stable value until the next emit.
  const created = getChannel(queryClient, sarId);
  created.snapshot = computeSnapshot(created);
  return created.snapshot;
}

export function hasUnsavedSarChanges(queryClient: QueryClient, sarId: string): boolean {
  return getSarSaveSnapshot(queryClient, sarId).hasUnsavedChanges;
}

// Filtering or collapsing can unmount local field editors and drop their text.
export function hasDirtySarFields(client: QueryClient, sarId: string) {
  const channel = peekChannel(client, sarId);
  return channel !== undefined && [...channel.editors.values()].some((editor) => editor.dirty && !editor.outsideFacts);
}

function subscribeSarSaveState(queryClient: QueryClient, sarId: string, listener: () => void): () => void {
  const channel = getChannel(queryClient, sarId);
  channel.listeners.add(listener);
  return () => {
    channel.listeners.delete(listener);
  };
}

export function useSarSaveState(sarId: string): SarSaveSnapshot {
  const queryClient = useQueryClient();
  const subscribe = useCallback(
    (listener: () => void) => subscribeSarSaveState(queryClient, sarId, listener),
    [queryClient, sarId],
  );
  const getSnapshot = useCallback(() => getSarSaveSnapshot(queryClient, sarId), [queryClient, sarId]);
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_SNAPSHOT);
}

export function registerSarEditor(queryClient: QueryClient, sarId: string, editor: RegisteredEditor): () => void {
  const channel = getChannel(queryClient, sarId);
  channel.editors.set(editor.id, editor);
  emit(channel);
  return () => {
    const current = channel.editors.get(editor.id);
    if (current === editor) {
      channel.editors.delete(editor.id);
      emit(channel);
    }
  };
}

export function clearSarFailedWrite(queryClient: QueryClient, sarId: string, key: string): void {
  const channel = peekChannel(queryClient, sarId);
  if (!channel || !channel.failedWrites.has(key)) return;
  channel.failedWrites.delete(key);
  emit(channel);
}

export function clearAllSarFailedWrites(queryClient: QueryClient, sarId: string): void {
  const channel = peekChannel(queryClient, sarId);
  if (!channel || channel.failedWrites.size === 0) return;
  channel.failedWrites.clear();
  emit(channel);
}

const FIELDS_WRITE_PREFIX = 'fields:';

/** The write key of a field update. A provisional item (`list[+v0]`) carries its value, as its path names no item yet. */
export function sarFieldsWriteKey(fields: readonly { path: string; value: string }[]): string {
  return `${FIELDS_WRITE_PREFIX}${fields
    .map((field) => (field.path.includes('[+') ? `${field.path}=${field.value}` : field.path))
    .sort()
    .join(',')}`;
}

function fieldPathsOf(key: string): string[] | null {
  return key.startsWith(FIELDS_WRITE_PREFIX) ? key.slice(FIELDS_WRITE_PREFIX.length).split(',') : null;
}

export function discardFailedSarWrites(queryClient: QueryClient, sarId: string): void {
  const channel = peekChannel(queryClient, sarId);
  if (!channel) return;
  const discarded = new Set([...channel.failedWrites.keys()].flatMap((key) => fieldPathsOf(key) ?? [key]));
  channel.failedWrites.clear();
  for (const editor of channel.editors.values()) editor.onDiscard?.(discarded);
  emit(channel);
}

const IGNORE_ISSUES_WRITE_PREFIX = 'ignore-issues:';

export function sarIgnoreIssuesWriteKey(issues: readonly { path: string; code: string }[]): string {
  return `${IGNORE_ISSUES_WRITE_PREFIX}${issues
    .map((issue) => `${issue.path}/${issue.code}`)
    .sort()
    .join(',')}`;
}

function ignoredIssuesOf(key: string): string[] | null {
  return key.startsWith(IGNORE_ISSUES_WRITE_PREFIX) ? key.slice(IGNORE_ISSUES_WRITE_PREFIX.length).split(',') : null;
}

// Replaying a failed write that touched any confirmed path would overwrite the newer value, and
// replaying an add to a list that took a later add could duplicate an item whose response was
// lost (the chips show the saved list either way). Retries run newest first for the same reason.
function clearSupersededWrites(channel: SarSaveChannel, key: string): void {
  channel.failedWrites.delete(key);
  const confirmedIssues = ignoredIssuesOf(key);
  if (confirmedIssues) {
    // A failed batch is dropped whole: its other Warnings stay visibly unchanged, to ignore again.
    for (const failedKey of [...channel.failedWrites.keys()]) {
      if (ignoredIssuesOf(failedKey)?.some((issue) => confirmedIssues.includes(issue))) {
        channel.failedWrites.delete(failedKey);
      }
    }
    return;
  }
  const confirmed = fieldPathsOf(key) ?? [];
  const written = confirmed.filter((path) => !path.includes('[+'));
  const addedTo = confirmed.flatMap((path) => (path.includes('[+') ? [path.slice(0, path.indexOf('[+') + 2)] : []));
  if (written.length === 0 && addedTo.length === 0) return;
  for (const failedKey of [...channel.failedWrites.keys()]) {
    const paths = fieldPathsOf(failedKey) ?? [];
    if (paths.some((path) => written.includes(path) || addedTo.some((prefix) => path.startsWith(prefix)))) {
      channel.failedWrites.delete(failedKey);
    }
  }
}

function dropFailedFieldWrites(queryClient: QueryClient, sarId: string, matches: (path: string) => boolean): void {
  const channel = peekChannel(queryClient, sarId);
  if (!channel) return;
  for (const key of [...channel.failedWrites.keys()]) {
    if (fieldPathsOf(key)?.some(matches)) channel.failedWrites.delete(key);
  }
  emit(channel);
}

/** The analyst dropped a staged value whose add failed: replaying it would bring it back. */
export function dropFailedSarItemAdd(queryClient: QueryClient, sarId: string, container: string, value: string): void {
  dropFailedFieldWrites(queryClient, sarId, (path) => path.startsWith(`${container}[+`) && path.endsWith(`=${value}`));
}

/** The analyst put these fields back to their saved values: a failed write of them is abandoned. */
export function dropFailedSarFieldWrites(queryClient: QueryClient, sarId: string, paths: readonly string[]): void {
  dropFailedFieldWrites(queryClient, sarId, (path) => paths.includes(path));
}

/** Runs a retry in the draft write scope, so no new edit is sent with the same version meanwhile. */
export function runInSarDraftScope<T>(
  queryClient: QueryClient,
  sarId: string,
  run: () => Promise<T>,
  fields?: readonly SarFieldWrite[],
): Promise<T> {
  return queryClient
    .getMutationCache()
    .build(queryClient, {
      scope: { id: sarDraftWriteScopeId(sarId) },
      mutationFn: (_fields: readonly SarFieldWrite[] | undefined) => run(),
    })
    .execute(fields);
}

function sarFieldWrites(sarId: string, path: string): MutationFilters {
  const scopeId = sarDraftWriteScopeId(sarId);
  return {
    predicate: ({ options, state: { variables } }) =>
      options.scope?.id === scopeId && Array.isArray(variables) && variables.some((write) => write?.path === path),
  };
}

export function isSarFieldWritePending(queryClient: QueryClient, sarId: string, path: string): boolean {
  return queryClient.isMutating(sarFieldWrites(sarId, path)) > 0;
}

export function useSarFieldWritePending(sarId: string, path: string): boolean {
  return useIsMutating(sarFieldWrites(sarId, path)) > 0;
}

/**
 * Tracks a SAR draft write for save status, retries and export/navigation guards.
 * Only a write that threw is kept for retry: a refused one (even on retry) was already reported
 * and reloaded, cannot succeed when replayed, and would block export for good.
 */
export async function trackSarWrite<T>(
  queryClient: QueryClient,
  sarId: string,
  options: {
    key: string;
    run: () => Promise<T>;
    isSuccess: (result: T) => boolean;
    retry: () => Promise<boolean>;
  },
): Promise<T> {
  const channel = getChannel(queryClient, sarId);
  channel.running++;
  emit(channel);
  let failed = false;
  try {
    const result = await options.run();
    if (options.isSuccess(result)) {
      clearSupersededWrites(channel, options.key);
      channel.lastSavedAt = Date.now();
    } else {
      channel.failedWrites.delete(options.key);
    }
    return result;
  } catch (error) {
    failed = !isRedirect(error);
    throw error;
  } finally {
    if (failed && !isLocked(queryClient, sarId)) {
      channel.failedWrites.set(options.key, { key: options.key, retry: options.retry });
    }
    channel.running--;
    emit(channel);
  }
}

function blurActiveSarInput(): void {
  if (typeof document === 'undefined') return;
  const active = document.activeElement;
  if (!(active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) return;
  if (!active.closest('[data-sar-field], [data-sar-draft]')) return;
  active.blur();
}

// A saved editor reports itself clean only once React re-renders it with the confirmed SAR,
// so give it a few ticks. Text typed during the save keeps it dirty, as it should.
async function reconcileEditors(channel: SarSaveChannel) {
  const deadline = Date.now() + 500;
  while (countDirtyEditors(channel) && Date.now() < deadline) {
    await new Promise<void>((resolve) => setTimeout(resolve, 10));
    await waitForWrites(channel);
  }
}

// Scoped mutations include queued edits whose mutationFn hasn't started yet.
// React Query notifies the channel when each one finishes or leaves the queue.
async function waitForWrites(channel: SarSaveChannel) {
  while (channel.running || countPendingScopedMutations(channel.queryClient, channel.sarId)) {
    await new Promise<void>((resolve) => {
      const wake = () => {
        channel.listeners.delete(wake);
        resolve();
      };
      channel.listeners.add(wake);
    });
  }
}

/** Waits for in-flight saves, such as the one a blur starts, without saving editors itself. */
export async function settleSarWrites(queryClient: QueryClient, sarId: string): Promise<SarSaveSnapshot> {
  const channel = getChannel(queryClient, sarId);
  // Only a save that was running can leave an editor about to turn clean.
  const saving = channel.running > 0 || countPendingScopedMutations(queryClient, sarId) > 0;
  await waitForWrites(channel);
  if (saving) await reconcileEditors(channel);
  return computeSnapshot(channel);
}

export function retryFailedSarWrites(client: QueryClient, sarId: string) {
  return flushPendingSarWrites(client, sarId, true);
}

export async function flushPendingSarWrites(
  queryClient: QueryClient,
  sarId: string,
  retry = false,
): Promise<SarFlushResult> {
  const channel = getChannel(queryClient, sarId);
  channel.flushingCount++;
  emit(channel);
  try {
    blurActiveSarInput();
    await waitForWrites(channel);

    // Live editors first: their newer text supersedes a stored failure.
    for (const editor of [...channel.editors.values()]) {
      if (!editor.dirty || !editor.flush) continue;
      const flushed = await editor.flush();
      if (flushed === 'incomplete') return { ok: false, reason: 'unsaved_edits' };
      if (!flushed) return { ok: false, reason: 'save_failed' };
    }
    await waitForWrites(channel);
    if (!retry && channel.failedWrites.size) return { ok: false, reason: 'save_failed' };
    if (retry) {
      for (const entry of [...channel.failedWrites.values()].reverse()) {
        await waitForWrites(channel);
        if (channel.failedWrites.get(entry.key) !== entry) continue;
        try {
          if (!(await entry.retry())) return { ok: false, reason: 'save_failed' };
        } catch (error) {
          if (isRedirect(error)) throw error;
          return { ok: false, reason: 'save_failed', threw: true };
        }
      }
    }
    await waitForWrites(channel);
    await reconcileEditors(channel);
    if (channel.failedWrites.size) return { ok: false, reason: 'save_failed' };
    if (countDirtyEditors(channel)) return { ok: false, reason: 'unsaved_edits' };
    return { ok: true };
  } finally {
    channel.flushingCount--;
    emit(channel);
  }
}
