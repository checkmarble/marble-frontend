import { Spinner } from '@app-builder/components/Spinner';
import { isSarLocked, type Sar, type SarCitation, type SarObjectRef, type SarStep } from '@app-builder/models/sar';
import { isSarProposalActionable, type SarMessage, type SarProposedAction } from '@app-builder/models/sar-agent';
import { sarPathLabel } from '@app-builder/models/sar-draft';
import { type SarSchema } from '@app-builder/models/sar-schema';
import {
  useDecideSarMessageActionMutation,
  usePostSarMessageMutation,
  useSarMessagesQuery,
} from '@app-builder/queries/sar/agent';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { isRedirect } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Tag, TextArea } from 'ui-design-system';
import { Icon } from 'ui-icons';

export const SAR_CHAT_INPUT_ID = 'sar-case-agent-chat-input';

const stepSuggestionKeys = {
  inputs: ['sar:chat.suggestions.why_suggested', 'sar:chat.suggestions.missing_inputs'],
  draft: ['sar:chat.suggestions.low_confidence', 'sar:chat.suggestions.blocking'],
  review: ['sar:chat.suggestions.before_filing'],
} as const satisfies Record<SarStep, readonly ParseKeys<['sar']>[]>;

const proposalStatusKey = {
  proposed: 'sar:chat.proposal.status.proposed',
  accepted: 'sar:chat.proposal.status.accepted',
  refused: 'sar:chat.proposal.status.refused',
  expired: 'sar:chat.proposal.status.expired',
} as const satisfies Record<SarProposedAction['status'], ParseKeys<['sar']>>;

/**
 * Figma A5 / A9 · The Case Agent chat at the bottom of the panel. It follows the focused Fact, cites its sources and
 * applies a proposed change only once the analyst confirms it.
 */
export function SarAgentChat({
  sar,
  schema,
  step,
  focusedFieldPath,
  unscopedPath,
  onUnscopedPathChange,
  onJumpToField,
  onJumpToObject,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  step: SarStep;
  focusedFieldPath: string | null;
  /** The focused Fact the analyst took out of scope; lifted so “Ask about” can put it back. */
  unscopedPath: string | null;
  onUnscopedPathChange: (path: string | null) => void;
  onJumpToField: (path: string) => void;
  onJumpToObject: (object: SarObjectRef) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const messagesQuery = useSarMessagesQuery(sar.id, { enabled: true });
  const postMessage = usePostSarMessageMutation(sar);
  const [text, setText] = useState('');
  const scopePath = step === 'draft' && focusedFieldPath && unscopedPath !== focusedFieldPath ? focusedFieldPath : null;
  const scopeLabel = scopePath ? (schema ? sarPathLabel(schema, sar, scopePath) : scopePath) : null;
  const labelOf = (path: string) => (schema ? sarPathLabel(schema, sar, path) : path);

  const send = async (message: string, fromComposer: boolean) => {
    const trimmed = message.trim();
    if (!trimmed || postMessage.isPending) return;
    try {
      const posted = await postMessage.mutateAsync({ text: trimmed, ...(scopePath ? { path: scopePath } : {}) });
      if (posted && fromComposer) setText((current) => (current === message ? '' : current));
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  const suggestions: string[] = [
    ...(scopeLabel ? [t('sar:chat.suggestions.explain_field', { label: scopeLabel })] : []),
    ...stepSuggestionKeys[step].map((key) => t(key)),
  ];
  const messages = messagesQuery.data ?? [];

  return (
    <section aria-label={t('sar:chat.title')} className="flex flex-col gap-sm">
      {messages.length > 0 ? (
        <ol aria-label={t('sar:chat.messages')} className="flex flex-col gap-sm">
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              sar={sar}
              message={message}
              labelOf={labelOf}
              onJumpToField={onJumpToField}
              onJumpToObject={onJumpToObject}
            />
          ))}
        </ol>
      ) : messagesQuery.isError ? (
        <p className="text-xs text-red-primary">{t('common:global_error')}</p>
      ) : null}
      {postMessage.isPending ? (
        <p role="status" className="flex items-center gap-xs text-xs text-grey-secondary">
          <Spinner className="size-3.5" />
          {t('sar:chat.thinking')}
        </p>
      ) : null}

      <div className="bg-surface-card sticky bottom-0 flex flex-col gap-xs pt-1">
        <div role="group" aria-label={t('sar:chat.suggestions.label')} className="flex flex-wrap gap-1">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={postMessage.isPending}
              className="bg-purple-background-light text-purple-primary hover:bg-purple-background cursor-pointer rounded-full px-2 py-0.5 text-2xs font-medium disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => void send(suggestion, false)}
            >
              {suggestion}
            </button>
          ))}
        </div>
        {scopePath && scopeLabel ? (
          <div className="flex items-center gap-xs text-2xs text-grey-secondary">
            <span>{t('sar:chat.scope', { label: scopeLabel })}</span>
            <Button
              variant="secondary"
              appearance="link"
              mode="icon"
              size="small"
              aria-label={t('sar:chat.clear_scope')}
              onClick={() => onUnscopedPathChange(scopePath)}
            >
              <Icon icon="cross" className="size-3" />
            </Button>
          </div>
        ) : null}
        <form
          className="flex items-end gap-xs"
          onSubmit={(event) => {
            event.preventDefault();
            void send(text, true);
          }}
        >
          <TextArea
            id={SAR_CHAT_INPUT_ID}
            className="min-h-9 flex-1 text-xs"
            rows={2}
            maxLength={4000}
            aria-label={t('sar:chat.input')}
            placeholder={
              scopeLabel ? t('sar:chat.placeholder_field', { label: scopeLabel }) : t('sar:chat.placeholder')
            }
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void send(text, true);
              }
            }}
          />
          <Button type="submit" variant="primary" size="small" disabled={postMessage.isPending || !text.trim()}>
            {t('sar:chat.send')}
          </Button>
        </form>
      </div>
    </section>
  );
}

function ChatMessage({
  sar,
  message,
  labelOf,
  onJumpToField,
  onJumpToObject,
}: {
  sar: Sar;
  message: SarMessage;
  labelOf: (path: string) => string;
  onJumpToField: (path: string) => void;
  onJumpToObject: (object: SarObjectRef) => void;
}) {
  const { t } = useTranslation(['sar']);
  const fromAgent = message.role === 'agent';
  return (
    <li
      aria-label={t(fromAgent ? 'sar:chat.from_agent' : 'sar:chat.from_analyst')}
      className={cn('flex flex-col gap-1 text-xs', fromAgent ? 'items-start' : 'items-end')}
    >
      <Card
        color={fromAgent ? 'purple' : undefined}
        className={cn('flex max-w-[90%] flex-col gap-1 px-2.5 py-1.5', !fromAgent && 'bg-grey-background-light')}
      >
        {message.path ? (
          <button
            type="button"
            className="text-2xs text-purple-primary cursor-pointer self-start hover:underline"
            onClick={() => message.path && onJumpToField(message.path)}
          >
            {t('sar:chat.about', { label: labelOf(message.path) })}
          </button>
        ) : null}
        <p className="whitespace-pre-wrap text-grey-primary">{message.text}</p>
        {message.sources.length > 0 ? (
          <SarCitations citations={message.sources} onJumpToObject={onJumpToObject} />
        ) : null}
      </Card>
      {message.proposedActions.map((action) => (
        <ProposalCard key={action.id} sar={sar} messageId={message.id} action={action} labelOf={labelOf} />
      ))}
    </li>
  );
}

export function SarCitations({
  citations,
  onJumpToObject,
}: {
  citations: SarCitation[];
  onJumpToObject: (object: SarObjectRef) => void;
}) {
  const { t } = useTranslation(['sar']);
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-2xs text-grey-secondary">{t('sar:draft.details.sources')}</span>
      {citations.map((citation, index) => {
        const label = citation.reference ? `${citation.label} · ${citation.reference}` : citation.label;
        const object = citation.object;
        return object ? (
          <button
            key={`${citation.kind}/${citation.label}/${index}`}
            type="button"
            className="bg-purple-background-light text-purple-primary cursor-pointer rounded px-1.5 py-0.5 text-2xs font-medium hover:underline"
            onClick={() => onJumpToObject(object)}
          >
            {label}
          </button>
        ) : (
          <Tag key={`${citation.kind}/${citation.label}/${index}`} color="grey" size="xs">
            {label}
          </Tag>
        );
      })}
    </div>
  );
}

function ProposalCard({
  sar,
  messageId,
  action,
  labelOf,
}: {
  sar: Sar;
  messageId: string;
  action: SarProposedAction;
  labelOf: (path: string) => string;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const { structuredContext } = useSarCapabilities();
  const decide = useDecideSarMessageActionMutation(sar);
  const [confirming, setConfirming] = useState(false);
  const actionable = isSarProposalActionable(action, { structuredContext }) && !isSarLocked(sar);
  const replacesHuman = action.changes.some((change) => change.replacesHumanValue);

  const handleDecide = async (decision: 'accept' | 'refuse') => {
    try {
      const decided = await decide.mutateAsync({ messageId, actionId: action.id, decision });
      if (decided) setConfirming(false);
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  return (
    <Card
      as="article"
      aria-label={action.label}
      className="border-purple-border flex w-full flex-col gap-1.5 border px-2.5 py-1.5"
    >
      <div className="flex items-center justify-between gap-xs">
        <span className="font-medium text-grey-primary">{action.label}</span>
        <Tag
          color={action.status === 'accepted' ? 'green' : action.status === 'proposed' ? 'purple' : 'grey'}
          size="xs"
        >
          {t(proposalStatusKey[action.status])}
        </Tag>
      </div>
      {action.changes.length > 0 ? (
        <ul className="flex flex-col gap-0.5">
          {action.changes.map((change) => (
            <li key={change.path} className="flex flex-wrap items-center gap-1 text-grey-secondary">
              <span className="font-medium text-grey-primary">{labelOf(change.path)}</span>
              <span>{change.from || '—'}</span>
              <Icon icon="arrow-right" className="size-3 rtl:-scale-x-100" aria-hidden />
              <span className="text-grey-primary">{change.to || '—'}</span>
              {change.replacesHumanValue ? (
                <Tag color="orange" size="xs">
                  {t('sar:chat.proposal.replaces_human')}
                </Tag>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {action.object ? (
        <span className="text-grey-secondary">
          {action.object.table} · {action.object.objectId}
        </span>
      ) : null}
      {action.text ? <p className="whitespace-pre-wrap text-grey-secondary">{action.text}</p> : null}
      {actionable ? (
        confirming ? (
          <div role="group" aria-label={t('sar:chat.proposal.confirm_label')} className="flex flex-wrap gap-xs">
            <span className="w-full text-grey-secondary">
              {t(replacesHuman ? 'sar:chat.proposal.confirm_human' : 'sar:chat.proposal.confirm')}
            </span>
            <Button
              variant="primary"
              size="small"
              disabled={decide.isPending}
              onClick={() => void handleDecide('accept')}
            >
              {t('sar:chat.proposal.confirm_apply')}
            </Button>
            <Button variant="secondary" appearance="link" size="small" onClick={() => setConfirming(false)}>
              {t('common:cancel')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-xs">
            <Button variant="primary" appearance="stroked" size="small" onClick={() => setConfirming(true)}>
              {t('sar:chat.proposal.apply')}
            </Button>
            <Button
              variant="secondary"
              appearance="link"
              size="small"
              disabled={decide.isPending}
              onClick={() => void handleDecide('refuse')}
            >
              {t('sar:chat.proposal.refuse')}
            </Button>
          </div>
        )
      ) : null}
    </Card>
  );
}
