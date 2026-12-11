import { type SarIssue, type SarTodo, type SarValue, sarFormatFamily } from '@app-builder/models/sar';
import {
  hasSarDraftToReview,
  isSarValueUnreviewed,
  type SarDraftField,
  type SarDraftItem,
  type SarDraftList,
  type SarDraftNode,
  type SarDraftRow,
  type SarValueStatus,
  sarComputedSourcesOf,
  sarItemHasToReview,
  sarItemLabel,
  sarPathLabel,
  sarRefSelectOptions,
  sarValueStatus,
} from '@app-builder/models/sar-draft';
import { type SarCodeList } from '@app-builder/models/sar-schema';
import { type ParseKeys } from 'i18next';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, cn, Input, Tag, type TagProps } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { sarDraftDomId, useSarDraft } from './SarDraftContext';
import { SarFieldInput, SarMultiCodeInput } from './SarFieldInput';

export function SarDraftNodeView({ node, depth }: { node: SarDraftNode; depth: number }) {
  const { toReviewOnly } = useSarDraft();
  if (toReviewOnly && !hasSarDraftToReview(node)) return null;
  if (node.kind === 'field') return <SarDraftFieldView node={node} />;
  if (node.kind === 'list') return <SarDraftListView node={node} depth={depth} />;
  return (
    <div id={sarDraftDomId(node.path)} className="flex flex-col gap-sm">
      {depth > 0 ? <NodeHeading label={node.group.label} depth={depth} /> : null}
      <div className={cn('flex flex-col gap-sm', depth > 0 && 'ps-md')}>
        {node.children.map((child) => (
          <SarDraftNodeView key={child.path} node={child} depth={depth + 1} />
        ))}
      </div>
    </div>
  );
}

function NodeHeading({ label, depth }: { label: string; depth: number }) {
  return (
    <span className={cn('text-grey-secondary font-medium uppercase', depth > 1 ? 'text-2xs' : 'text-xs')}>{label}</span>
  );
}

function SarDraftListView({ node, depth }: { node: SarDraftList; depth: number }) {
  const { t } = useTranslation(['sar']);
  const { readOnly, toReviewOnly, addItem } = useSarDraft();
  const { group } = node;
  const canAdd = group.itemsEditable && !readOnly && (group.maxItems === null || node.items.length < group.maxItems);
  const items = toReviewOnly ? node.items.filter(sarItemHasToReview) : node.items;

  return (
    <div id={sarDraftDomId(node.path)} className="flex flex-col gap-sm">
      <div className="flex items-center gap-sm">
        <NodeHeading label={group.label} depth={depth} />
        <span className="text-2xs text-grey-secondary">
          {t('sar:draft.list.count', { count: node.items.length, max: group.maxItems ?? '∞' })}
        </span>
      </div>
      <IssueList issues={node.issues} />
      <TodoList todos={node.todos} />
      {items.map((item) => (
        <SarDraftItemView key={item.path} list={node} item={item} depth={depth} />
      ))}
      {canAdd ? (
        <Button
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
    </div>
  );
}

function SarDraftItemView({ list, item, depth }: { list: SarDraftList; item: SarDraftItem; depth: number }) {
  const { t } = useTranslation(['sar']);
  const { schema, sar, readOnly, removeItem, preview, jumpTo } = useSarDraft();
  const label = `${list.group.label} ${item.index + 1}`;

  return (
    <section
      id={sarDraftDomId(item.path)}
      aria-label={label}
      className="border-purple-border flex flex-col gap-sm border-s-2 ps-md"
    >
      <div className="flex flex-wrap items-center gap-sm">
        <span className="text-s font-medium">{label}</span>
        {item.sources.map((source) => (
          <button
            key={`${source.table}/${source.objectId}`}
            type="button"
            className="text-xs text-purple-primary hover:underline"
            aria-label={t('sar:draft.reference.preview', { label: `${source.table} ${source.objectId}` })}
            onClick={() => preview(source)}
          >
            {source.table} · {source.objectId}
          </button>
        ))}
        {list.group.itemsEditable && !readOnly ? (
          <Button
            variant="secondary"
            appearance="link"
            size="small"
            className="ms-auto max-w-full min-w-0"
            title={t('sar:draft.list.remove', { label })}
            onClick={() => void removeItem(item.path)}
          >
            <span className="truncate">{t('sar:draft.list.remove', { label })}</span>
          </Button>
        ) : null}
      </div>
      {item.computedFrom.length > 0 ? (
        <div className="flex flex-wrap items-center gap-xs text-xs text-grey-secondary">
          <span>{t('sar:draft.computed.from')}</span>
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
    </section>
  );
}

function SarDraftFieldView({ node }: { node: SarDraftField }) {
  const { t } = useTranslation(['sar']);
  const { readOnly, toReviewOnly, addItem } = useSarDraft();
  const { field } = node;
  if (!field.repeatable) {
    const [row] = node.rows;
    return row ? <SarDraftRowView row={row} /> : null;
  }
  if (field.codeList) return <SarMultiCodeFieldView node={node} codeList={field.codeList} />;
  const rows = toReviewOnly ? node.rows.filter((r) => r.toReview) : node.rows;
  const canAdd = field.editable && !readOnly && (field.maxItems === null || node.rows.length < field.maxItems);
  return (
    <div id={sarDraftDomId(node.path)} className="flex flex-col gap-xs">
      <span className="text-s font-medium">{field.label}</span>
      <IssueList issues={node.issues} />
      <TodoList todos={node.todos} />
      {rows.map((row) => (
        <SarDraftRowView key={row.path} row={row} />
      ))}
      {canAdd ? (
        <Button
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

const confidenceKey = {
  high: 'sar:draft.confidence.high',
  medium: 'sar:draft.confidence.medium',
  low: 'sar:draft.confidence.low',
} as const satisfies Record<NonNullable<SarValue['confidence']>, ParseKeys<['sar']>>;

const originKey = {
  llm: 'sar:draft.origin.llm',
  org_setting: 'sar:draft.origin.org_setting',
  computed: 'sar:draft.origin.computed',
  manual: 'sar:draft.origin.manual',
} as const satisfies Record<SarValue['origin'], ParseKeys<['sar']>>;

function SarDraftRowView({ row }: { row: SarDraftRow }) {
  const { t } = useTranslation(['sar']);
  const draft = useSarDraft();
  const [showDetails, setShowDetails] = useState(false);
  const { field, value } = row;
  const status = sarValueStatus(value);
  const editable = field.editable && !draft.readOnly;
  const current = value?.value ?? '';
  const missing = current === '' && row.issues.some(isRequiredIssue);

  return (
    <FieldRowLayout
      path={row.path}
      label={field.label}
      subtitle={valueSubtitle(field.description, value)}
      invalid={row.issues.some((i) => i.severity === 'blocking')}
      onFocus={() => draft.focusField(row.path)}
      editor={<RowEditor key={`${current}|${row.precision?.value?.value ?? ''}`} row={row} editable={editable} />}
      status={
        <>
          {missing ? <RequiredTag /> : <StatusTag status={status} value={value} />}
          {editable && status === 'case_agent' ? <AcceptRejectButtons paths={[row.path]} label={field.label} /> : null}
          {editable && status !== 'case_agent' && draft.history.has(row.path) ? (
            <Button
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
              onClick={() => setShowDetails((open) => !open)}
            >
              <Icon icon="history" className="size-4" />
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
  const unreviewed = rows.filter((r) => isSarValueUnreviewed(r.value));
  const issues = [...node.issues, ...rows.flatMap((r) => r.issues)];
  const precision = rows.find((r) => r.precision)?.precision ?? null;
  const needsPrecision = precision !== null && filled.some((r) => codeList.otherCodes.includes(r.value?.value ?? ''));
  const shown = unreviewed[0] ?? filled.find((r) => sarValueStatus(r.value) === 'human') ?? filled[0];

  return (
    <FieldRowLayout
      path={node.path}
      label={field.label}
      subtitle={valueSubtitle(field.description, shown?.value ?? null)}
      invalid={issues.some((i) => i.severity === 'blocking')}
      onFocus={shown ? () => draft.focusField(shown.path) : undefined}
      editor={
        <div className="flex flex-col gap-xs">
          <SarMultiCodeInput
            id={`sar-draft-input-${node.path}`}
            field={field}
            codeList={codeList}
            values={filled.map((r) => r.value?.value ?? '')}
            invalid={issues.some((i) => i.severity === 'blocking')}
            disabled={!editable}
            onAdd={(code) => void draft.addValue(node.path, code)}
            onRemove={(code) => {
              const removed = filled.find((r) => r.value?.value === code);
              if (removed) void draft.removeItem(removed.path);
            }}
          />
          {needsPrecision && precision ? (
            <PrecisionInput
              key={precision.value?.value ?? ''}
              precision={precision}
              editable={editable}
              onSave={(text) => void draft.write([{ path: precision.path, value: text }])}
            />
          ) : null}
        </div>
      }
      status={
        <>
          {filled.length === 0 && issues.some(isRequiredIssue) ? (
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
      {filled.length > 0 && field.maxItems !== null ? (
        <span className="text-2xs text-grey-secondary">
          {t('sar:draft.list.count', { count: filled.length, max: field.maxItems })}
        </span>
      ) : null}
    </FieldRowLayout>
  );
}

function FieldRowLayout({
  path,
  label,
  subtitle,
  invalid,
  onFocus,
  editor,
  status,
  children,
}: {
  path: string;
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
      onFocusCapture={() => {
        setActiveField(path);
        onFocus?.();
      }}
      className={cn(
        'flex flex-col gap-xs rounded-md px-sm py-xs outline-none',
        invalid ? 'bg-red-background' : selected && 'bg-purple-background-light',
        active && 'ring-2 ring-purple-primary',
      )}
    >
      <div className="flex items-start gap-md">
        <div className="flex w-48 shrink-0 flex-col pt-xs">
          <span className="text-s font-medium break-words">{label}</span>
          {subtitle ? <span className="text-2xs text-grey-secondary break-words">{subtitle}</span> : null}
          {selected ? (
            <Tag color="purple" size="small" className="mt-xs self-start">
              <Icon icon="tick" className="size-3.5" />
              {t('sar:draft.selection.selected')}
            </Tag>
          ) : null}
        </div>
        <div className="min-w-0 flex-1">{editor}</div>
        <div className="flex min-h-10 shrink-0 flex-wrap items-center justify-end gap-xs">{status}</div>
      </div>
      <div className="flex flex-col gap-xs ps-[calc(12rem+var(--spacing-md))]">{children}</div>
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
          ? t('sar:draft.status.case_agent_confidence', { confidence: t(confidenceKey[value.confidence]) })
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

/** Accept, or reject: clearing a value, or removing the values of a multi-select. */
function AcceptRejectButtons({
  paths,
  label,
  rejectsByRemoving = false,
}: {
  paths: string[];
  label: string;
  rejectsByRemoving?: boolean;
}) {
  const { t } = useTranslation(['sar']);
  const draft = useSarDraft();
  return (
    <>
      <Button variant="primary" size="small" onClick={() => void draft.accept(paths)}>
        <Icon icon="tick" className="size-4" />
        {t('sar:draft.value.accept')}
      </Button>
      <Button
        variant="secondary"
        mode="icon"
        size="small"
        aria-label={t('sar:draft.value.reject', { label })}
        onClick={() => {
          if (!rejectsByRemoving) void draft.reject(paths);
          else for (const path of paths) void draft.removeItem(path);
        }}
      >
        <Icon icon="cross" className="size-4" />
      </Button>
    </>
  );
}

function RowEditor({ row, editable }: { row: SarDraftRow; editable: boolean }) {
  const { t } = useTranslation(['sar']);
  const { schema, sar, write, jumpTo, preview } = useSarDraft();
  const { field, precision } = row;
  const current = row.value?.value ?? '';
  const [text, setText] = useState(current);
  const [code, setCode] = useState(current);
  const otherCodes = field.codeList?.otherCodes ?? [];
  const needsPrecision = precision !== null && otherCodes.includes(code);
  const refItemLabel = field.refTargets.length > 0 && current ? sarItemLabel(schema, sar, current) : null;
  const badDate = field.type === 'date' && text !== '' && !SAR_DATE_PATTERN.test(text);
  const choosesOnChange = field.codeList !== null || field.type === 'boolean' || field.type === 'ref';

  const commitChoice = (next: string) => {
    setCode(next);
    if (precision && otherCodes.includes(next)) return; // waits for its precision
    const writes = [{ path: row.path, value: next }];
    // A repeatable field shares its precision with its other values, which may still need it.
    if (precision && !field.repeatable && (precision.value?.value ?? '') !== '') {
      writes.push({ path: precision.path, value: '' });
    }
    if (next !== current || writes.length > 1) void write(writes);
  };

  return (
    <div className="flex flex-col gap-xs">
      <div className="flex items-center gap-xs">
        <div className="min-w-0 flex-1">
          <SarFieldInput
            id={`sar-draft-input-${row.path}`}
            field={field}
            value={choosesOnChange ? code : text}
            invalid={badDate || row.issues.some((i) => i.severity === 'blocking')}
            disabled={!editable}
            placeholder={field.required ? t('sar:field.missing_placeholder') : undefined}
            refOptions={field.type === 'ref' ? sarRefSelectOptions(schema, sar, field.refTargets) : undefined}
            onChange={choosesOnChange ? commitChoice : setText}
            onCommit={() => {
              if (text !== current && !badDate) void write([{ path: row.path, value: text }]);
            }}
          />
        </div>
        {badDate ? (
          <Tag color="red" size="small">
            {t('sar:draft.value.date_format')}
          </Tag>
        ) : null}
        {refItemLabel ? (
          <>
            <Button
              variant="secondary"
              mode="icon"
              size="small"
              aria-label={t('sar:draft.reference.go_to', { label: refItemLabel })}
              onClick={() => jumpTo(current)}
            >
              <Icon icon="arrow-right" className="size-4" />
            </Button>
            {(sar.itemSources[current] ?? []).slice(0, 1).map((source) => (
              <Button
                key={`${source.table}/${source.objectId}`}
                variant="secondary"
                mode="icon"
                size="small"
                aria-label={t('sar:draft.reference.preview', { label: refItemLabel })}
                onClick={() => preview(source)}
              >
                <Icon icon="eye" className="size-4" />
              </Button>
            ))}
          </>
        ) : null}
      </div>
      {needsPrecision && precision ? (
        <PrecisionInput
          precision={precision}
          editable={editable}
          onSave={(precisionText) =>
            void write([
              { path: row.path, value: code },
              { path: precision.path, value: precisionText },
            ])
          }
        />
      ) : null}
    </div>
  );
}

const SAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function PrecisionInput({
  precision,
  editable,
  onSave,
}: {
  precision: NonNullable<SarDraftRow['precision']>;
  editable: boolean;
  onSave: (text: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [text, setText] = useState(precision.value?.value ?? '');
  const empty = text.trim() === '';
  return (
    <div className="flex flex-col gap-xs">
      <div className="flex items-end gap-sm">
        <label className="flex flex-1 flex-col gap-xs text-xs">
          <span>{t('sar:draft.precision.label', { label: precision.field.label })}</span>
          <Input
            aria-required
            aria-invalid={empty}
            borderColor={empty ? 'redfigma-47' : 'greyfigma-90'}
            value={text}
            disabled={!editable}
            maxLength={precision.field.maxLength ?? undefined}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <Button variant="primary" size="small" disabled={!editable || empty} onClick={() => onSave(text)}>
          {t('sar:draft.precision.save')}
        </Button>
      </div>
      {empty ? <span className="text-xs text-red-primary">{t('sar:draft.precision.required')}</span> : null}
    </div>
  );
}

function ValueDetails({ value }: { value: SarValue }) {
  const { t } = useTranslation(['sar']);
  return (
    <dl className="bg-grey-background-light grid grid-cols-[auto_1fr] gap-x-md gap-y-xs rounded-md p-sm text-xs">
      <dt className="text-grey-secondary">{t('sar:draft.details.origin')}</dt>
      <dd>{t(originKey[value.origin])}</dd>
      {value.confidence ? (
        <>
          <dt className="text-grey-secondary">{t('sar:draft.details.confidence')}</dt>
          <dd>{t(confidenceKey[value.confidence])}</dd>
        </>
      ) : null}
      {value.justification ? (
        <>
          <dt className="text-grey-secondary">{t('sar:draft.details.justification')}</dt>
          <dd>{value.justification}</dd>
        </>
      ) : null}
      {value.sources.length > 0 ? (
        <>
          <dt className="text-grey-secondary">{t('sar:draft.details.sources')}</dt>
          <dd>
            <ul className="flex flex-col">
              {value.sources.map((s) => (
                <li key={`${s.table}/${s.objectId}/${s.field}`}>
                  {t('sar:draft.details.source', {
                    table: s.table,
                    id: s.objectId,
                    field: s.field,
                    raw: s.rawValue,
                  })}
                </li>
              ))}
            </ul>
          </dd>
        </>
      ) : null}
      {value.computation ? (
        <>
          <dt className="text-grey-secondary">{t('sar:draft.details.computation')}</dt>
          <dd>{value.computation.name}</dd>
        </>
      ) : null}
    </dl>
  );
}

function IssueList({ issues, editAt = [] }: { issues: SarIssue[]; editAt?: string[] }) {
  const { t } = useTranslation(['sar']);
  const { schema, sar, jumpTo } = useSarDraft();
  if (issues.length === 0) return null;
  return (
    <ul className="flex flex-col gap-xs">
      {issues.map((issue) => (
        <li
          key={`${issue.path}/${issue.code}`}
          className={cn('text-xs', issue.severity === 'blocking' ? 'text-red-primary' : 'text-orange-primary')}
        >
          <span className="font-medium">
            {issue.severity === 'blocking' ? t('sar:draft.issue.blocking') : t('sar:draft.issue.warning')}
          </span>{' '}
          {issue.message}
          {editAt.length > 0 ? (
            <span className="ms-xs inline-flex flex-wrap items-center gap-x-xs">
              <span className="text-grey-secondary">{t('sar:draft.issue.edit_in')}</span>
              {editAt.map((path) => {
                const label = sarPathLabel(schema, sar, path);
                return (
                  <button
                    key={path}
                    type="button"
                    className="font-medium text-purple-primary hover:underline"
                    aria-label={t('sar:draft.reference.go_to', { label })}
                    onClick={() => jumpTo(path)}
                  >
                    {label}
                  </button>
                );
              })}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function TodoList({ todos }: { todos: SarTodo[] }) {
  if (todos.length === 0) return null;
  return (
    <ul className="flex flex-col gap-xs">
      {todos.map((todo) =>
        todo.questionId !== null ? (
          <QuestionCard key={todo.questionId} todo={todo} questionId={todo.questionId} />
        ) : (
          <li key={`${todo.kind}/${todo.message}`} className="text-xs text-purple-primary">
            {todo.message}
          </li>
        ),
      )}
    </ul>
  );
}

/** A Case Agent Question, answered by choosing one of its ready-made options. */
function QuestionCard({ todo, questionId }: { todo: SarTodo; questionId: string }) {
  const { t } = useTranslation(['sar']);
  const { questions, readOnly, chooseOption } = useSarDraft();
  const [choosing, setChoosing] = useState(false);
  const question = questions.get(questionId);
  const blocking = question?.blocking ?? todo.severity === 'blocking';

  return (
    <li
      aria-label={t('sar:draft.question.label')}
      data-sar-question
      className="border-purple-primary bg-purple-background-light flex flex-col gap-sm rounded-md border p-sm"
    >
      <div className="flex items-center gap-xs">
        <Tag color="purple" size="small">
          <Icon icon="helpcenter" className="size-3.5" />
          {t('sar:draft.question.label')}
        </Tag>
        {blocking ? (
          <Tag color="red" size="small">
            {t('sar:draft.question.blocking')}
          </Tag>
        ) : null}
      </div>
      <p className="text-s">{question?.text ?? todo.message}</p>
      {question && question.options.length > 0 ? (
        <div className="flex flex-wrap gap-xs">
          {question.options.map((option, index) => (
            <Button
              key={option.label}
              variant="primary"
              appearance="stroked"
              size="small"
              disabled={readOnly || choosing}
              className="max-w-full min-w-0"
              title={option.label}
              aria-keyshortcuts={index < 9 ? String(index + 1) : undefined}
              data-sar-question-option
              onClick={() => {
                setChoosing(true);
                void chooseOption(questionId, index).finally(() => setChoosing(false));
              }}
            >
              <span className="truncate">{option.label}</span>
            </Button>
          ))}
        </div>
      ) : null}
    </li>
  );
}
