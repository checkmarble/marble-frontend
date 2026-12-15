import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { sarQueryKey } from './sar';
import {
  flushPendingSarWrites,
  getSarSaveSnapshot,
  registerSarEditor,
  retryFailedSarWrites,
  sarFieldsWriteKey,
  sarIgnoreIssuesWriteKey,
  trackSarWrite,
} from './save-state';

const SAR_ID = 'sar-1';

function write(client: QueryClient, key: string, outcome: 'ok' | 'refused' | 'throws', retry = async () => true) {
  return trackSarWrite(client, SAR_ID, {
    key,
    run: async () => {
      if (outcome === 'throws') throw new Error('network');
      return outcome === 'ok';
    },
    isSuccess: (ok) => ok,
    retry,
  });
}

describe('SAR save state', () => {
  it.each([
    [
      'a failed write when another user locks the declaration',
      async (client: QueryClient) => {
        await expect(write(client, 'fields:analysis', 'throws')).rejects.toThrow();
        expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(1);
        client.setQueryData(sarQueryKey(SAR_ID), { status: 'in_review' });
        expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(0);
        await expect(write(client, 'fields:late', 'throws')).rejects.toThrow();
      },
    ],
    ['a refused write', async (client: QueryClient) => void (await write(client, 'choose-question:q-1', 'refused'))],
    [
      'a failed write whose retry is refused',
      async (client: QueryClient) => {
        await expect(
          write(
            client,
            'choose-question:q-1',
            'throws',
            async () => (await write(client, 'choose-question:q-1', 'refused')) === true,
          ),
        ).rejects.toThrow();
        expect(await retryFailedSarWrites(client, SAR_ID)).toEqual({ ok: false, reason: 'save_failed' });
      },
    ],
  ])('does not keep %s, so it cannot block export', async (_, run) => {
    const client = new QueryClient();
    await run(client);
    expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(0);
    expect(await flushPendingSarWrites(client, SAR_ID)).toEqual({ ok: true });
  });

  it('keeps a write that threw until a retry or a newer write of any of its paths or Warnings', async () => {
    const client = new QueryClient();
    await expect(
      write(client, 'fields:a', 'throws', async () => (await write(client, 'fields:a', 'ok')) === true),
    ).rejects.toThrow();
    expect(await flushPendingSarWrites(client, SAR_ID)).toEqual({ ok: false, reason: 'save_failed' });
    expect(await retryFailedSarWrites(client, SAR_ID)).toEqual({ ok: true });

    await expect(write(client, 'fields:code,precision', 'throws')).rejects.toThrow();
    await write(client, 'fields:other', 'ok');
    expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(1);
    await write(client, 'fields:code', 'ok');
    expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(0);

    const addX = sarFieldsWriteKey([{ path: 'codes[+v0]', value: 'X' }]);
    await expect(write(client, addX, 'throws')).rejects.toThrow();
    await write(client, sarFieldsWriteKey([{ path: 'other[+v0]', value: 'Y' }]), 'ok');
    expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(1);
    await write(client, sarFieldsWriteKey([{ path: 'codes[+v0]', value: 'Y' }]), 'ok');
    expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(0);

    const warning = (path: string) => ({ path, code: 'free_text' });
    await expect(write(client, sarIgnoreIssuesWriteKey([warning('a'), warning('b')]), 'throws')).rejects.toThrow();
    await write(client, sarIgnoreIssuesWriteKey([warning('c')]), 'ok');
    expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(1);
    await write(client, sarIgnoreIssuesWriteKey([warning('a')]), 'ok');
    expect(getSarSaveSnapshot(client, SAR_ID).failedCount).toBe(0);
  });

  it.each([
    ['saves a live editor before refusing on the older failure it supersedes', true, { ok: true }],
    [
      'reports an editor that cannot be saved yet as unsaved',
      'incomplete' as const,
      { ok: false, reason: 'unsaved_edits' },
    ],
  ])('%s', async (_, flushed, expected) => {
    const client = new QueryClient();
    await expect(write(client, 'fields:analysis', 'throws')).rejects.toThrow();
    let unregister: () => void = () => undefined;
    const register = (dirty: boolean) => {
      unregister = registerSarEditor(client, SAR_ID, {
        id: 'editor',
        dirty,
        flush: async () => {
          if (flushed !== true) return flushed;
          const saved = (await write(client, 'fields:analysis', 'ok')) === true;
          setTimeout(() => register(false)); // React re-renders the editor clean after the save
          return saved;
        },
      });
    };
    register(true);
    expect(await flushPendingSarWrites(client, SAR_ID)).toEqual(expected);
    unregister();
  });
});
