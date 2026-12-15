import { Callout } from '@app-builder/components/Callout';
import { FormatContext } from '@app-builder/contexts/FormatContext';
import {
  isSarActionAllowed,
  type Sar,
  type SarStatus,
  type SarSummary,
  sarComplementReceiptReference,
  sarFormatFamily,
  sarSendBackComment,
} from '@app-builder/models/sar';
import { useCreateSarMutation } from '@app-builder/queries/sar/create-sar';
import {
  type SarTransitionInput,
  useSarTransitionsQuery,
  useTransitionSarMutation,
} from '@app-builder/queries/sar/lifecycle';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { formatDateTimeWithoutPresets, useFormatDateTime } from '@app-builder/utils/format';
import { isRedirect } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Modal, Tag, type TagProps, TextArea, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

export const sarStatusLabelKey = {
  pending: 'sar:status.pending',
  in_review: 'sar:status.in_review',
  filed: 'sar:status.filed',
  cancelled: 'sar:status.cancelled',
} as const satisfies Record<SarStatus, ParseKeys<['sar']>>;

const sarStatusColor = {
  pending: 'purple',
  in_review: 'orange',
  filed: 'green',
  cancelled: 'grey',
} as const satisfies Record<SarStatus, TagProps['color']>;

export function SarStatusTag({ status }: { status: SarStatus | null }) {
  const { t } = useTranslation(['sar']);
  const shown = status ?? 'pending';
  return (
    <Tag color={sarStatusColor[shown]} size="small" data-sar-status={shown}>
      {t(sarStatusLabelKey[shown])}
    </Tag>
  );
}

/** A filing date is a calendar date: format it without shifting it to the user's time zone. */
export function useFormatSarDate() {
  const { locale } = FormatContext.useValue();
  return (date: string) =>
    formatDateTimeWithoutPresets(date, { language: locale, dateStyle: 'medium', timeZone: 'UTC' });
}

export function SarHistory({
  history,
  openId,
  onOpen,
}: {
  history: SarSummary[];
  openId: string | null;
  onOpen: (sarId: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const formatDateTime = useFormatDateTime();
  const formatSarDate = useFormatSarDate();
  const headingId = useId();
  if (history.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="flex shrink-0 flex-col gap-xs">
      <Typo variant="subtitle2" as="h2" id={headingId}>
        {t('sar:history.title', { count: history.length })}
      </Typo>
      <ul className="border-grey-border divide-grey-border bg-surface-card max-h-[25vh] divide-y overflow-y-auto rounded-md border">
        {history.map((summary) => {
          const open = summary.id === openId;
          return (
            <li key={summary.id} className="flex flex-wrap items-center justify-between gap-sm px-md py-sm text-s">
              <div className="flex flex-wrap items-center gap-sm">
                <SarStatusTag status={summary.status} />
                <span className="font-medium">{sarFormatFamily(summary.formatKey).toUpperCase()}</span>
                <span className="text-grey-secondary text-xs">
                  {summary.status === 'filed' && summary.filedAt
                    ? t('sar:history.filed_on', { date: formatSarDate(summary.filedAt) })
                    : summary.status === 'cancelled' && summary.cancelledAt
                      ? t('sar:history.cancelled_on', {
                          date: formatDateTime(summary.cancelledAt, { dateStyle: 'medium' }),
                        })
                      : t('sar:history.created_on', {
                          date: formatDateTime(summary.createdAt, { dateStyle: 'medium' }),
                        })}
                </span>
                {summary.receiptReference ? (
                  <span className="text-grey-secondary font-mono text-xs">{summary.receiptReference}</span>
                ) : null}
                {summary.complementOfId ? (
                  <Tag color="blue" size="small">
                    {(() => {
                      const ref = sarComplementReceiptReference(summary, history);
                      return ref ? t('sar:complement.of_receipt', { receipt: ref }) : t('sar:complement.tag');
                    })()}
                  </Tag>
                ) : null}
              </div>
              <Button
                variant="secondary"
                size="small"
                aria-pressed={open}
                disabled={open}
                onClick={() => onOpen(summary.id)}
              >
                {open ? t('sar:history.viewing') : t('sar:history.open')}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SarStateBanner({ sar }: { sar: Sar }) {
  const { t } = useTranslation(['sar']);
  const { lifecycle } = useSarCapabilities();
  const formatDateTime = useFormatDateTime();
  const formatSarDate = useFormatSarDate();
  // The lock follows the SAR's data, so its banner shows even with the switch off; the comment needs the history.
  const transitionsQuery = useSarTransitionsQuery(sar.id, { enabled: lifecycle && sar.status === 'pending' });

  const sentBack = sarSendBackComment(sar, transitionsQuery.data ?? []);
  if (sentBack) {
    return (
      <Callout color="orange" icon="arrow-left" iconColor="orange" bordered align="start" role="status">
        <div className="flex flex-col gap-xs">
          <span className="font-medium">
            {t('sar:state.sent_back', {
              date: formatDateTime(sentBack.createdAt, { dateStyle: 'medium', timeStyle: 'short' }),
            })}
          </span>
          {sentBack.note ? (
            <p dir="auto" className="whitespace-pre-wrap break-words">
              {sentBack.note}
            </p>
          ) : null}
        </div>
      </Callout>
    );
  }
  if (sar.status === 'in_review') {
    return (
      <Callout color="orange" icon="lock" iconColor="orange" bordered role="status">
        {t('sar:state.in_review')}
      </Callout>
    );
  }
  if (sar.status === 'filed') {
    return (
      <Callout color="purple" icon="lock" iconColor="purple" bordered role="status">
        {sar.filing
          ? t('sar:state.filed', {
              format: sarFormatFamily(sar.formatKey).toUpperCase(),
              date: formatSarDate(sar.filing.filedAt),
              receipt: sar.filing.receiptReference,
            })
          : t('sar:state.filed_no_details')}
      </Callout>
    );
  }
  if (sar.status === 'cancelled') {
    return (
      <Callout color="grey" icon="lock" bordered align="start" role="status">
        <div className="flex flex-col gap-xs">
          <span>
            {sar.cancelledAt
              ? t('sar:state.cancelled_on', { date: formatDateTime(sar.cancelledAt, { dateStyle: 'medium' }) })
              : t('sar:state.cancelled')}
          </span>
          {sar.cancelReason ? (
            <p dir="auto" className="whitespace-pre-wrap break-words">
              {sar.cancelReason}
            </p>
          ) : null}
        </div>
      </Callout>
    );
  }
  return null;
}

type NoteAction = Extract<SarTransitionInput['action'], 'send_for_review' | 'send_back' | 'cancel'>;

const noteDialogKeys = {
  send_for_review: {
    button: 'sar:actions.send_for_review',
    title: 'sar:actions.send_for_review_title',
    description: 'sar:actions.send_for_review_description',
    label: 'sar:actions.note_label',
    submit: 'sar:actions.send_for_review',
  },
  send_back: {
    button: 'sar:actions.send_back',
    title: 'sar:actions.send_back_title',
    description: 'sar:actions.send_back_description',
    label: 'sar:actions.comment_label',
    submit: 'sar:actions.send_back',
  },
  cancel: {
    button: 'sar:actions.cancel',
    title: 'sar:actions.cancel_title',
    description: 'sar:actions.cancel_description',
    label: 'sar:actions.reason_label',
    submit: 'sar:actions.cancel_confirm',
  },
} as const satisfies Record<NoteAction, Record<string, ParseKeys<['sar']>>>;

const NOTE_REQUIRED: Record<NoteAction, boolean> = { send_for_review: false, send_back: true, cancel: true };

function input(action: NoteAction, text: string): SarTransitionInput {
  const note = text.trim();
  if (action === 'send_back') return { action, comment: note };
  if (action === 'cancel') return { action, reason: note };
  return note ? { action, note } : { action };
}

export function SarNoteAction({
  sar,
  action,
  disabled = false,
  describedBy,
  open,
  onOpenChange,
  primary = false,
}: {
  sar: Sar;
  action: NoteAction;
  disabled?: boolean;
  describedBy?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  primary?: boolean;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const keys = noteDialogKeys[action];
  const [text, setText] = useState('');
  const textId = useId();
  const transition = useTransitionSarMutation(sar);
  const missing = NOTE_REQUIRED[action] && text.trim() === '';

  async function submit() {
    if (missing || disabled || transition.isPending) return;
    try {
      const done = await transition.mutateAsync(input(action, text));
      if (done) {
        setText('');
        onOpenChange(false);
      }
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  }

  return (
    <Modal.Root
      open={open}
      onOpenChange={(next) => {
        if (transition.isPending) return;
        if (!next) setText('');
        onOpenChange(next);
      }}
    >
      <Modal.Trigger asChild>
        <Button
          disabled={disabled}
          variant={primary ? 'primary' : 'secondary'}
          aria-describedby={describedBy}
          aria-keyshortcuts={primary ? 'Meta+Enter Control+Enter' : undefined}
        >
          {t(keys.button)}
        </Button>
      </Modal.Trigger>
      <Modal.Content>
        <Modal.Title>{t(keys.title)}</Modal.Title>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-col gap-sm p-lg text-s">
            <p className="text-grey-secondary">{t(keys.description)}</p>
            <label htmlFor={textId} className="font-medium">
              {t(keys.label)}
              {NOTE_REQUIRED[action] ? null : <span className="text-grey-secondary"> {t('sar:actions.optional')}</span>}
            </label>
            <TextArea
              id={textId}
              rows={4}
              maxLength={2000}
              value={text}
              required={NOTE_REQUIRED[action]}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
          <Modal.Footer>
            <Modal.FooterButton isCloseButton label={t('common:cancel')} />
            <Modal.FooterButton
              type="submit"
              variant={action === 'cancel' ? 'destructive' : 'primary'}
              label={t(keys.submit)}
              disabled={missing || disabled || transition.isPending}
              isLoading={transition.isPending}
            />
          </Modal.Footer>
        </form>
      </Modal.Content>
    </Modal.Root>
  );
}

export function SarRecallAction({ sar }: { sar: Sar }) {
  const { t } = useTranslation(['sar', 'common']);
  const transition = useTransitionSarMutation(sar);
  return (
    <Button
      variant="secondary"
      disabled={transition.isPending}
      onClick={() =>
        transition.mutateAsync({ action: 'recall' }).catch((error: unknown) => {
          if (isRedirect(error)) throw error;
          toast.error(t('common:errors.unknown'));
        })
      }
    >
      <Icon icon="arrow-left" className="size-4 rtl:-scale-x-100" aria-hidden />
      {t('sar:actions.recall')}
    </Button>
  );
}

export function SarCancelAction({ sar }: { sar: Sar }) {
  const { lifecycle } = useSarCapabilities();
  const [open, setOpen] = useState(false);
  if (!lifecycle || !isSarActionAllowed(sar, 'cancel')) return null;
  return <SarNoteAction sar={sar} action="cancel" open={open} onOpenChange={setOpen} />;
}

export function SarComplementTag({ sar }: { sar: Pick<Sar, 'complementOfId' | 'complementOfReceiptReference'> }) {
  const { t } = useTranslation(['sar']);
  const { complement } = useSarCapabilities();
  if (!complement || !sar.complementOfId) return null;
  return (
    <Tag color="blue" size="small">
      {sar.complementOfReceiptReference
        ? t('sar:complement.of_receipt', { receipt: sar.complementOfReceiptReference })
        : t('sar:complement.tag')}
    </Tag>
  );
}

export function SarDraftComplementAction({
  sar,
  onCreated,
}: {
  sar: Pick<Sar, 'id' | 'caseId' | 'formatKey'>;
  onCreated: (created: Sar) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const createSar = useCreateSarMutation(sar.caseId);

  async function handleDraftComplement() {
    if (createSar.isPending) return;
    try {
      const created = await createSar.mutateAsync({ formatKey: sar.formatKey, complementOf: sar.id });
      if (created) onCreated(created);
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  }

  return (
    <Button
      variant="primary"
      disabled={createSar.isPending}
      aria-busy={createSar.isPending || undefined}
      onClick={() => void handleDraftComplement()}
    >
      {createSar.isPending ? <Icon icon="spinner" className="size-4 animate-spin" aria-hidden /> : null}
      {t('sar:complement.draft_button')}
    </Button>
  );
}
