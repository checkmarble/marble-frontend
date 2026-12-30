import { type SarIssue, type SarValue, sarFormatFamily } from '@app-builder/models/sar';
import {
  isSarValueUnreviewed,
  type SarDraftField,
  type SarDraftItem,
  type SarDraftList,
  type SarDraftNode,
  type SarDraftRow,
  type SarValueStatus,
  sarComputedSourcesOf,
  sarItemLabel,
  sarPathFromTemplate,
  sarValueStatus,
} from '@app-builder/models/sar-draft';
import { type SarCodeList } from '@app-builder/models/sar-schema';
import { type ParseKeys } from 'i18next';
import { Fragment, type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, cn, Separator, Tag, type TagProps, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarCollapsible, useSarStickyScrollMargin } from './SarCollapsible';
import { type SarDraftIssueFilter, sarDraftDomId, sarDraftInputDomId, useSarDraft } from './SarDraftContext';
import { IssueList, TodoList, ValueDetails } from './SarDraftRowDetails';
import { AcceptRejectButtons, PrecisionInput, RowEditor } from './SarDraftRowEditor';
import { SarMultiCodeInput } from './SarFieldInput';
import { sarConfidenceLabelKey } from './SarShared';
import { matchesFieldIssueFilter } from './sarDraftReview';
import { useSarEditGuard } from './useSarEditGuard';

type ReviewPaths = ReadonlySet<string> | null;

function rowMatchesFilter(row: SarDraftRow, reviewPaths: ReviewPaths, issueFilter: SarDraftIssueFilter): boolean {
  if (reviewPaths && !reviewPaths.has(row.path)) return false;
  return matchesFieldIssueFilter(row.issues, issueFilter);
}

function itemMatchesFilter(item: SarDraftItem, reviewPaths: ReviewPaths, issueFilter: SarDraftIssueFilter): boolean {
  if (reviewPaths && !reviewPaths.has(item.path)) return false;
  if (issueFilter === 'all') return true;
  return (
    matchesFieldIssueFilter(item.issues, issueFilter) ||
    item.children.some((child) => nodeMatchesFilter(child, reviewPaths, issueFilter))
  );
}

function nodeMatchesFilter(node: SarDraftNode, reviewPaths: ReviewPaths, issueFilter: SarDraftIssueFilter): boolean {
  if (reviewPaths && !reviewPaths.has(node.path)) return false;
  if (issueFilter === 'all') return true;
  if (matchesFieldIssueFilter(node.issues, issueFilter)) return true;
  if (node.kind === 'field') return node.rows.some((row) => matchesFieldIssueFilter(row.issues, issueFilter));
  if (node.kind === 'group') return node.children.some((child) => nodeMatchesFilter(child, reviewPaths, issueFilter));
  return node.items.some((item) => itemMatchesFilter(item, reviewPaths, issueFilter));
}

export function SarDraftNodeView({ node, depth }: { node: SarDraftNode; depth: number }) {
  const { reviewPaths, issueFilter, collapsed, setNodeOpen } = useSarDraft();
  if (!nodeMatchesFilter(node, reviewPaths, issueFilter)) return null;
  if (node.kind === 'field') return <SarDraftFieldView node={node} />;
  if (node.kind === 'list') return <SarDraftListView node={node} depth={depth} />;
  if (depth === 0) {
    return (
      <div id={sarDraftDomId(node.path)} className="flex flex-col gap-sm">
        {node.children.map((child) => (
          <SarDraftNodeView key={child.path} node={child} depth={depth + 1} />
        ))}
      </div>
    );
  }
  return (
    <SarCollapsible
      variant="plain"
      sticky
      id={sarDraftDomId(node.path)}
      open={!collapsed.has(node.path)}
      onOpenChange={(open) => setNodeOpen(node.path, open)}
      title={node.group.label}
      contentClassName="flex flex-col gap-xs ps-md pt-xs"
    >
      {node.children.map((child) => (
        <SarDraftNodeView key={child.path} node={child} depth={depth + 1} />
      ))}
    </SarCollapsible>
  );
}

function SarDraftListView({ node, depth }: { node: SarDraftList; depth: number }) {
  const { t } = useTranslation(['sar']);
  const { readOnly, reviewPaths, issueFilter, collapsed, setNodeOpen, addItem } = useSarDraft();
  const { group } = node;
  const canAdd = group.itemsEditable && !readOnly && (group.maxItems === null || node.items.length < group.maxItems);
  const items = node.items.filter((item) => itemMatchesFilter(item, reviewPaths, issueFilter));

  return (
    <SarCollapsible
      variant="plain"
      sticky
      id={sarDraftDomId(node.path)}
      open={!collapsed.has(node.path)}
      onOpenChange={(open) => setNodeOpen(node.path, open)}
      title={group.label}
      headerMeta={
        <span className="text-xs text-grey-secondary">
          {t('sar:draft.list.count', { count: node.items.length, max: group.maxItems ?? '∞' })}
        </span>
      }
      contentClassName="flex flex-col gap-sm ps-md pt-xs"
    >
      <IssueList issues={node.issues} />
      <TodoList todos={node.todos} />
      {items.map((item, index) => (
        <Fragment key={item.path}>
          {index > 0 ? <Separator decorative className="bg-grey-disabled my-xs" /> : null}
          <SarDraftItemView list={node} item={item} depth={depth} />
        </Fragment>
      ))}
      {canAdd ? (
        <Button
          data-test="sar-item-add"
          variant="secondary"
          size="small"
          className="max-w-full min-w-0 self-start"
          title={t('sar:draft.list.add', { label: group.label })}
          onClick={() => void addItem(node.path)}
        >
          <Icon icon="plus" className="size-4 shrink-0" />
          <span className="truncate">{t('sar:draft.list.add', { label: group.label })}</span>
        </Button>
      ) : null}
    </SarCollapsible>
  );
}

function SarDraftItemView({ list, item, depth }: { list: SarDraftList; item: SarDraftItem; depth: number }) {
  const { t } = useTranslation(['sar']);
  const { schema, sar, readOnly, collapsed, setNodeOpen, removeItem, preview, jumpTo } = useSarDraft();
  const label = sarItemLabel(schema, sar, item.path) ?? `${list.group.label} ${item.index + 1}`;

  return (
    <SarCollapsible
      variant="plain"
      sticky
      as="section"
      id={sarDraftDomId(item.path)}
      ariaLabel={label}
      open={!collapsed.has(item.path)}
      onOpenChange={(open) => setNodeOpen(item.path, open)}
      title={label}
      headerMeta={item.sources.map((source) => (
        <button
          key={`${source.table}/${source.objectId}`}
          type="button"
          className="text-xs text-purple-primary hover:underline"
          aria-label={t('sar:draft.reference.preview', { label: `${source.table} ${source.objectId}` })}
          onClick={(event) => {
            event.stopPropagation();
            preview(source);
          }}
        >
          {source.table} · {source.objectId}
        </button>
      ))}
      headerActions={
        list.group.itemsEditable && !readOnly ? (
          <Button
            data-test="sar-item-remove"
            data-sar-path={item.path}
            variant="secondary"
            appearance="link"
            size="small"
            className="max-w-full min-w-0"
            title={t('sar:draft.list.remove', { label })}
            onClick={(event) => {
              event.stopPropagation();
              void removeItem(item.path);
            }}
          >
            <span className="truncate">{t('sar:draft.list.remove', { label })}</span>
          </Button>
        ) : null
      }
      contentClassName="flex flex-col gap-xs ps-md pt-xs"
    >
      {item.computedFrom.length > 0 ? (
        <div className="flex flex-wrap items-center gap-xs text-xs text-grey-secondary">
          <span>{t(readOnly ? 'sar:draft.computed.from' : 'sar:draft.computed.from_editable')}</span>
          {item.computedFrom.map((source) => {
            const sourceLabel = sarItemLabel(schema, sar, source) ?? source;
            return (
              <button
                key={source}
                type="button"
                className="text-purple-primary hover:underline"
                aria-label={t('sar:draft.reference.go_to', { label: sourceLabel })}
                onClick={() => jumpTo(source)}
              >
                {sourceLabel}
              </button>
            );
          })}
        </div>
      ) : null}
      <IssueList issues={item.issues} />
      <TodoList todos={item.todos} />
      {item.children.map((child) => (
        <SarDraftNodeView key={child.path} node={child} depth={depth + 1} />
      ))}
    </SarCollapsible>
  );
}

function SarDraftFieldView({ node }: { node: SarDraftField }) {
  const { t } = useTranslation(['sar']);
  const { readOnly, reviewPaths, issueFilter, addItem } = useSarDraft();
  const { field } = node;
  if (!field.repeatable) {
    const [row] = node.rows;
    return row ? <SarDraftRowView row={row} /> : null;
  }
  if (field.codeList) return <SarMultiCodeFieldView node={node} codeList={field.codeList} />;
  const rows = node.rows.filter((row) => rowMatchesFilter(row, reviewPaths, issueFilter));
  const canAdd = field.editable && !readOnly && (field.maxItems === null || node.rows.length < field.maxItems);
  return (
    <div id={sarDraftDomId(node.path)} className="flex flex-col gap-xs">
      <Typo variant="subtitle2" as="span">
        {field.label}
      </Typo>
      <IssueList issues={node.issues} />
      <TodoList todos={node.todos} />
      {rows.map((row) => (
        <SarDraftRowView key={row.path} row={row} />
      ))}
      {canAdd ? (
        <Button
          data-test="sar-value-add"
          variant="secondary"
          size="small"
          className="max-w-full min-w-0 self-start"
          title={t('sar:draft.list.add_value', { label: field.label })}
          onClick={() => void addItem(node.path)}
        >
          <Icon icon="plus" className="size-4 shrink-0" />
          <span className="truncate">{t('sar:draft.list.add_value', { label: field.label })}</span>
        </Button>
      ) : null}
    </div>
  );
}

const statusTag = {
  case_agent: null,
  accepted: { key: 'sar:draft.status.accepted', color: 'green' },
  human: { key: 'sar:draft.status.human', color: 'grey' },
  from_settings: { key: 'sar:draft.status.from_settings', color: 'grey' },
  computed: { key: 'sar:draft.status.computed', color: 'grey' },
  cleared: { key: 'sar:draft.status.cleared', color: 'grey' },
  empty: null,
} as const satisfies Record<SarValueStatus, { key: ParseKeys<['sar']>; color: TagProps['color'] } | null>;

function SarDraftRowView({ row }: { row: SarDraftRow }) {
  const { t } = useTranslation(['sar']);
  const draft = useSarDraft();
  const [showDetails, setShowDetails] = useState(false);
  const { field, value } = row;
  const status = sarValueStatus(value);
  const editable = field.editable && !draft.readOnly;
  const current = value?.value ?? '';
  const missing = current === '' && row.issues.some(isRequiredIssue);
  const inputId = field.type === 'boolean' ? undefined : sarDraftInputDomId(row.path);

  return (
    <FieldRowLayout
      path={row.path}
      inputId={inputId}
      label={field.label}
      subtitle={valueSubtitle(field.description, value)}
      invalid={row.issues.some((i) => i.severity === 'blocking')}
      onFocus={() => draft.focusField(row.path)}
      editor={<RowEditor row={row} editable={editable} />}
      status={
        <>
          {missing ? <RequiredTag /> : <StatusTag status={status} value={value} />}
          {editable && isSarValueUnreviewed(value) ? (
            <AcceptRejectButtons paths={[row.path]} label={field.label} />
          ) : null}
          {editable && !isSarValueUnreviewed(value) && draft.history.has(row.path) ? (
            <Button
              data-test="sar-value-undo"
              variant="secondary"
              appearance="link"
              size="small"
              onClick={() => void draft.undo(row.precision ? [row.path, row.precision.path] : [row.path])}
            >
              {t('sar:draft.value.undo')}
            </Button>
          ) : null}
          {row.item !== null && editable ? (
            <Button
              data-test="sar-value-remove"
              variant="secondary"
              mode="icon"
              size="small"
              aria-label={t('sar:draft.list.remove_value', { label: field.label })}
              onClick={() => {
                if (row.item !== null) void draft.removeItem(row.item);
              }}
            >
              <Icon icon="delete" className="size-4" />
            </Button>
          ) : null}
          {value && status !== 'empty' ? (
            <Button
              variant="secondary"
              mode="icon"
              size="small"
              aria-expanded={showDetails}
              aria-label={t('sar:draft.value.details', { label: field.label })}
              title={t('sar:draft.value.details_hint')}
              onClick={() => setShowDetails((open) => !open)}
            >
              <Icon icon="tip" className="size-4" />
            </Button>
          ) : null}
        </>
      }
    >
      {showDetails && value ? <ValueDetails value={value} /> : null}
      <IssueList
        issues={row.issues}
        editAt={field.nature === 'computed' && !field.editable ? sarComputedSourcesOf(draft.sar, row) : []}
      />
      <TodoList todos={row.todos} />
      {field.nature === 'computed' && !field.editable ? (
        <span className="text-2xs text-grey-secondary">{t('sar:draft.computed.hint')}</span>
      ) : null}
    </FieldRowLayout>
  );
}

/** The values of a repeatable code field, edited together as one multi-select. */
function SarMultiCodeFieldView({ node, codeList }: { node: SarDraftField; codeList: SarCodeList }) {
  const { t } = useTranslation(['sar']);
  const draft = useSarDraft();
  const { field, rows } = node;
  const editable = field.editable && !draft.readOnly;
  const filled = rows.filter((r) => (r.value?.value ?? '') !== '');
  const filledValues = filled.map((r) => r.value?.value ?? '');
  const unreviewed = rows.filter((r) => isSarValueUnreviewed(r.value));
  const issues = [...node.issues, ...rows.flatMap((r) => r.issues)];

  const precision = useMemo(() => {
    const fromRow = rows.find((r) => r.precision)?.precision;
    if (fromRow) return fromRow;
    if (!field.otherPrecision) return null;
    const precisionNode = draft.schema.nodes[field.otherPrecision];
    if (precisionNode?.kind !== 'field') return null;
    const precisionPath = sarPathFromTemplate(precisionNode.template, node.path);
    return { field: precisionNode, path: precisionPath, value: draft.sar.values[precisionPath] ?? null };
  }, [draft.sar.values, draft.schema.nodes, field.otherPrecision, node.path, rows]);

  const [pendingOtherCodes, setPendingOtherCodes] = useState<string[]>([]);
  const activePendingOtherCodes = pendingOtherCodes.filter((code) => !filledValues.includes(code));
  if (activePendingOtherCodes.length !== pendingOtherCodes.length) {
    setPendingOtherCodes(activePendingOtherCodes);
  }

  useSarEditGuard(activePendingOtherCodes.length > 0, {
    // Staged codes are only ever sent along with their precision.
    onDiscard: (discarded) => {
      if (precision && discarded.has(precision.path)) setPendingOtherCodes([]);
    },
  });

  const displayValues = [...filledValues, ...activePendingOtherCodes];
  const needsPrecision = precision !== null && displayValues.some((code) => codeList.otherCodes.includes(code));
  const shown = unreviewed[0] ?? filled.find((r) => sarValueStatus(r.value) === 'human') ?? filled[0];
  const inputId = sarDraftInputDomId(node.path);

  const handleAdd = (code: string) => {
    if (precision !== null && codeList.otherCodes.includes(code)) {
      setPendingOtherCodes((previous) => (previous.includes(code) ? previous : [...previous, code]));
      return;
    }
    void draft.addValue(node.path, code);
  };

  const handleRemove = async (code: string) => {
    if (activePendingOtherCodes.includes(code)) {
      setPendingOtherCodes((previous) => previous.filter((item) => item !== code));
      draft.dropFailedAdd(node.path, code);
      const otherRemains = [...filledValues, ...activePendingOtherCodes.filter((item) => item !== code)].some((item) =>
        codeList.otherCodes.includes(item),
      );
      if (precision && !otherRemains && (precision.value?.value ?? '') !== '') {
        await draft.write([{ path: precision.path, value: '' }]);
      }
      return;
    }
    const removed = filled.find((r) => r.value?.value === code);
    if (!removed) return;
    if (activePendingOtherCodes.length > 0) await draft.removeItem(removed.path);
    else await draft.removeValues([removed.path]);
  };

  return (
    <FieldRowLayout
      path={node.path}
      inputId={inputId}
      label={field.label}
      subtitle={valueSubtitle(field.description, shown?.value ?? null)}
      invalid={issues.some((i) => i.severity === 'blocking')}
      onFocus={shown ? () => draft.focusField(shown.path) : undefined}
      editor={
        <div className="flex flex-col gap-xs">
          <SarMultiCodeInput
            id={inputId}
            size="medium"
            field={field}
            codeList={codeList}
            values={displayValues}
            invalid={issues.some((i) => i.severity === 'blocking')}
            disabled={!editable}
            onAdd={handleAdd}
            onRemove={(code) => void handleRemove(code)}
          />
          {needsPrecision && precision ? (
            <PrecisionInput
              precision={precision}
              editable={editable}
              hasPendingCode={activePendingOtherCodes.length > 0}
              onSave={async (text) => {
                if (activePendingOtherCodes.length > 0) {
                  const staged = [...activePendingOtherCodes];
                  const ok = await draft.addValues(node.path, staged, [{ path: precision.path, value: text }]);
                  if (ok) {
                    setPendingOtherCodes((previous) => previous.filter((item) => !staged.includes(item)));
                  }
                  return ok;
                }
                return draft.write([{ path: precision.path, value: text }]);
              }}
            />
          ) : null}
        </div>
      }
      status={
        <>
          {displayValues.length === 0 && issues.some(isRequiredIssue) ? (
            <RequiredTag />
          ) : (
            <StatusTag status={sarValueStatus(shown?.value ?? null)} value={shown?.value ?? null} />
          )}
          {editable && unreviewed.length > 0 ? (
            <AcceptRejectButtons paths={unreviewed.map((r) => r.path)} label={field.label} rejectsByRemoving />
          ) : null}
        </>
      }
    >
      <IssueList issues={issues} />
      <TodoList todos={[...node.todos, ...rows.flatMap((r) => r.todos)]} />
      {displayValues.length > 0 && field.maxItems !== null ? (
        <span className="text-2xs text-grey-secondary">
          {t('sar:draft.list.count', { count: displayValues.length, max: field.maxItems })}
        </span>
      ) : null}
    </FieldRowLayout>
  );
}

const LONG_SUBTITLE_THRESHOLD = 90;

function ExpandableSubtitle({ text }: { text: string }) {
  const { t } = useTranslation(['sar']);
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > LONG_SUBTITLE_THRESHOLD || text.includes('\n');

  if (!isLong) {
    return <span className="text-2xs text-grey-secondary break-words">{text}</span>;
  }

  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className={cn('text-2xs text-grey-secondary break-words', !expanded && 'line-clamp-2')}>{text}</span>
      <button
        type="button"
        aria-expanded={expanded}
        className="text-2xs text-purple-primary font-medium hover:underline"
        onClick={() => setExpanded((open) => !open)}
      >
        {t(expanded ? 'sar:draft.description.show_less' : 'sar:draft.description.show_more')}
      </button>
    </div>
  );
}

function FieldRowLayout({
  path,
  inputId,
  label,
  subtitle,
  invalid,
  onFocus,
  editor,
  status,
  children,
}: {
  path: string;
  inputId?: string;
  label: string;
  subtitle: string | null;
  invalid: boolean;
  onFocus?: () => void;
  editor: ReactNode;
  status: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation(['sar']);
  const { activeField, setActiveField, selectedFields } = useSarDraft();
  const scrollMargin = useSarStickyScrollMargin();
  const active = activeField === path;
  const selected = selectedFields.has(path);
  return (
    <div
      id={sarDraftDomId(path)}
      role="group"
      aria-label={label}
      aria-current={active ? 'true' : undefined}
      tabIndex={-1}
      data-sar-field
      style={scrollMargin}
      onFocusCapture={() => {
        setActiveField(path);
        onFocus?.();
      }}
      className={cn(
        'flex flex-col gap-xs rounded-md px-sm py-xs outline-none',
        invalid ? 'bg-red-background dark:bg-red-primary/10' : selected && 'bg-purple-background-light',
        active && 'ring-2 ring-inset ring-purple-primary',
      )}
    >
      <div className="grid grid-cols-1 gap-xs @[640px]/draft:grid-cols-[minmax(10rem,12rem)_minmax(0,1fr)_auto] @[640px]/draft:items-start @[640px]/draft:gap-x-sm">
        <div className="flex min-w-0 flex-col gap-0.5 @[640px]/draft:pt-1">
          {inputId ? (
            <label htmlFor={inputId} className="text-s font-medium break-words">
              {label}
            </label>
          ) : (
            <span className="text-s font-medium break-words">{label}</span>
          )}
          {subtitle ? <ExpandableSubtitle text={subtitle} /> : null}
          {selected ? (
            <Tag color="purple" size="small" className="mt-xs self-start">
              <Icon icon="tick" className="size-3.5" />
              {t('sar:draft.selection.selected')}
            </Tag>
          ) : null}
        </div>
        <div className="min-w-0">{editor}</div>
        <div className="flex min-h-8 shrink-0 flex-wrap items-center justify-start gap-xs @[640px]/draft:justify-end">
          {status}
        </div>
        <div className="flex min-w-0 flex-col gap-xs empty:hidden @[640px]/draft:col-span-2 @[640px]/draft:col-start-2">
          {children}
        </div>
      </div>
    </div>
  );
}

/** Where the value comes from, as the design's "Data model · table.field"; the field description otherwise. */
function valueSubtitle(description: string | null, value: SarValue | null): string | null {
  const [source] = value?.sources ?? [];
  return source ? `${source.table}.${source.field}` : description;
}

function isRequiredIssue(issue: SarIssue): boolean {
  return issue.severity === 'blocking' && (issue.code === 'required' || issue.code === 'too_few_items');
}

function RequiredTag() {
  const { t } = useTranslation(['sar']);
  const { sar } = useSarDraft();
  return (
    <Tag color="red" size="small">
      {t('sar:draft.status.required', { format: sarFormatFamily(sar.formatKey).toUpperCase() })}
    </Tag>
  );
}

function StatusTag({ status, value }: { status: SarValueStatus; value: SarValue | null }) {
  const { t } = useTranslation(['sar']);
  if (status === 'case_agent') {
    return (
      <Tag color="purple" size="small">
        {value?.confidence
          ? t('sar:draft.status.case_agent_confidence', { confidence: t(sarConfidenceLabelKey[value.confidence]) })
          : t('sar:draft.status.case_agent')}
      </Tag>
    );
  }
  const tag = statusTag[status];
  return tag ? (
    <Tag color={tag.color} size="small">
      {t(tag.key)}
    </Tag>
  ) : null;
}
