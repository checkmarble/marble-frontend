import { isSarLocked, type Sar } from '@app-builder/models/sar';
import { sarQueryKey } from '@app-builder/queries/sar/sar';
import {
  clearAllSarFailedWrites,
  discardFailedSarWrites,
  flushPendingSarWrites,
  hasUnsavedSarChanges,
  retryFailedSarWrites,
  settleSarWrites,
  useSarSaveState,
} from '@app-builder/queries/sar/save-state';
import { useQueryClient } from '@tanstack/react-query';
import * as Router from '@tanstack/react-router';
import { isRedirect } from '@tanstack/react-router';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from 'ui-design-system';
import { Icon } from 'ui-icons';

// The router sees every navigation, including shortcuts, the case header and browser Back.
// Tab changes keep both editors mounted, so they can safely retain their local changes.
export function SarLeaveGuard({ sarId }: { sarId: string }) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const saveState = useSarSaveState(sarId);
  const [savingBeforeLeave, setSavingBeforeLeave] = useState(false);
  function shouldGuard() {
    const sar = queryClient.getQueryData<Sar>(sarQueryKey(sarId));
    return (!sar || !isSarLocked(sar)) && hasUnsavedSarChanges(queryClient, sarId);
  }
  const blocker = Router.useBlocker({
    withResolver: true,
    enableBeforeUnload: shouldGuard,
    shouldBlockFn: async ({ current, next }) => {
      if (!shouldGuard()) return false;
      if (
        current.pathname === next.pathname &&
        'step' in current.search &&
        'step' in next.search &&
        current.search.step === next.search.step &&
        ('sar' in current.search ? current.search.sar : undefined) ===
          ('sar' in next.search ? next.search.sar : undefined)
      )
        return false;
      // Clicking a link blurs the edited field and starts its save: ask only if work remains.
      // Unsaved editors are never saved here, so the analyst keeps the choice to discard.
      await settleSarWrites(queryClient, sarId);
      return shouldGuard();
    },
  });

  function handleStay() {
    if (!savingBeforeLeave) blocker.reset?.();
  }
  function handleDiscard() {
    clearAllSarFailedWrites(queryClient, sarId);
    blocker.proceed?.();
  }
  async function handleSaveAndLeave() {
    if (savingBeforeLeave) return;
    setSavingBeforeLeave(true);
    try {
      const result = await (saveState.failedCount ? retryFailedSarWrites : flushPendingSarWrites)(queryClient, sarId);
      if (result.ok) blocker.proceed?.();
      else {
        toast.error(t(result.reason === 'save_failed' ? 'sar:save.blocked_by_error' : 'sar:save.blocked_by_unsaved'));
        blocker.reset?.();
      }
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
      blocker.reset?.();
    } finally {
      setSavingBeforeLeave(false);
    }
  }
  return (
    <Modal.Root
      open={blocker.status === 'blocked'}
      onOpenChange={(open) => {
        if (!open) handleStay();
      }}
    >
      <Modal.Content>
        <Modal.Title>{t('sar:save.leave.title')}</Modal.Title>
        <div className="p-lg text-s text-grey-primary">
          {saveState.failedCount > 0 ? t('sar:save.leave.description_error') : t('sar:save.leave.description')}
        </div>
        <Modal.Footer>
          <Modal.FooterButton
            data-test="sar-leave-stay"
            variant="secondary"
            label={t('sar:save.leave.stay')}
            disabled={savingBeforeLeave}
            onClick={handleStay}
          />
          <Modal.FooterButton
            data-test="sar-leave-discard"
            variant="destructive"
            label={t('sar:save.leave.discard')}
            disabled={savingBeforeLeave}
            onClick={handleDiscard}
          />
          <Modal.FooterButton
            variant="primary"
            label={t('sar:save.leave.save_and_leave')}
            isLoading={savingBeforeLeave}
            onClick={() => void handleSaveAndLeave()}
          />
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
}

/** Footer save progress and retry affordance scoped to a single SAR. */
export function SarSaveStatusIndicator({ sarId, readOnly }: { sarId: string; readOnly: boolean }) {
  const { t, i18n } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const saveState = useSarSaveState(sarId);

  const handleRetry = async () => {
    try {
      const result = await retryFailedSarWrites(queryClient, sarId);
      if (!result.ok) {
        if (result.reason === 'unsaved_edits') {
          toast.error(t('sar:save.blocked_by_unsaved'), { id: `sar-save-blocked-${sarId}` });
        } else if (result.threw) {
          toast.error(t('common:errors.unknown'), { id: `sar-save-retry-error-${sarId}` });
        }
      }
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  if (saveState.status === 'idle') return null;

  if (saveState.status === 'error') {
    return (
      <div
        role="alert"
        data-test="sar-save-status"
        data-status="error"
        className="flex flex-wrap items-center gap-xs text-xs text-red-primary"
      >
        <Icon icon="error" className="size-4 shrink-0" aria-hidden />
        <span>{t('sar:save.error')}</span>
        {!readOnly && saveState.canRetry ? (
          <>
            <Button
              data-test="sar-save-retry"
              variant="secondary"
              appearance="link"
              size="small"
              onClick={() => void handleRetry()}
            >
              {t('sar:save.retry')}
            </Button>
            <Button
              data-test="sar-save-discard"
              variant="secondary"
              appearance="link"
              size="small"
              onClick={() => {
                discardFailedSarWrites(queryClient, sarId);
                void queryClient.invalidateQueries({ queryKey: sarQueryKey(sarId) });
              }}
            >
              {t('sar:save.discard')}
            </Button>
          </>
        ) : null}
      </div>
    );
  }

  return (
    <div
      role="status"
      data-test="sar-save-status"
      data-status={saveState.status}
      aria-live="polite"
      className="flex items-center gap-xs text-xs text-grey-secondary"
    >
      {saveState.status === 'saving' ? (
        <>
          <Icon icon="spinner" className="size-3.5 shrink-0 animate-spin" aria-hidden />
          <span>{t('sar:save.saving')}</span>
        </>
      ) : saveState.status === 'unsaved' ? (
        <span>{t('sar:save.unsaved')}</span>
      ) : (
        <>
          <Icon icon="tick" className="size-4 shrink-0 text-green-primary" aria-hidden />
          <span>
            {t('sar:save.saved', {
              time: new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' }).format(
                saveState.lastSavedAt ?? Date.now(),
              ),
            })}
          </span>
        </>
      )}
    </div>
  );
}
