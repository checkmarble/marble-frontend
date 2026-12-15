import { type Sar, type SarIssue } from '@app-builder/models/sar';
import { isSarDraftReadOnly, sarPathLabel } from '@app-builder/models/sar-draft';
import { type SarSchema, sarInputTextField } from '@app-builder/models/sar-schema';
import { useIgnoreSarIssuesMutation } from '@app-builder/queries/sar/draft';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { isRedirect } from '@tanstack/react-router';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { ExpandableText } from './SarExpandableText';

type IssueFilter = 'all' | 'blocking' | 'warning';

type IssueSectionGroup = {
  key: string;
  label: string | null;
  issues: SarIssue[];
};

function sectionForIssue(schema: SarSchema | undefined, path: string): { key: string; label: string | null } {
  if (!schema || !path) return { key: '__other__', label: null };
  const narrative = sarInputTextField(schema);
  if (narrative && path === narrative.template) {
    return { key: '__context__', label: narrative.label };
  }
  const section = schema.sections.find(
    (s) => path === s.name || path.startsWith(`${s.name}.`) || path.startsWith(`${s.name}[`),
  );
  return section ? { key: section.name, label: section.label } : { key: '__other__', label: null };
}

function groupIssuesBySection(issues: SarIssue[], schema: SarSchema | undefined): IssueSectionGroup[] {
  const groups = new Map<string, IssueSectionGroup>();
  for (const issue of issues) {
    const target = sectionForIssue(schema, issue.path);
    const existing = groups.get(target.key);
    if (existing) {
      existing.issues.push(issue);
    } else {
      groups.set(target.key, { key: target.key, label: target.label, issues: [issue] });
    }
  }

  if (!schema) return [...groups.values()];

  const orderedKeys = [...schema.sections.map((section) => section.name), '__context__', '__other__'];
  const ordered: IssueSectionGroup[] = [];
  for (const key of orderedKeys) {
    const group = groups.get(key);
    if (group && group.issues.length > 0) {
      ordered.push(group);
      groups.delete(key);
    }
  }
  for (const remaining of groups.values()) {
    if (remaining.issues.length > 0) ordered.push(remaining);
  }
  return ordered;
}

/** Figma A10b / A10c · Filterable validation issues & warnings triage grouped by severity and section. */
export function IssuesTriageCard({
  sar,
  schema,
  defaultOpen = true,
  onJumpToField,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  defaultOpen?: boolean;
  onJumpToField: (path: string) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const { warningTriage } = useSarCapabilities();
  const ignoreIssues = useIgnoreSarIssuesMutation(sar);
  const [filter, setFilter] = useState<IssueFilter>('all');
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);
  const [showIgnored, setShowIgnored] = useState(false);

  if (sar.issues.length === 0) return null;

  const open = manualOpen ?? defaultOpen;
  const canIgnore = warningTriage && !isSarDraftReadOnly(sar) && !ignoreIssues.isPending;
  const blocking = sar.issues.filter((issue) => issue.severity === 'blocking');
  const allWarnings = sar.issues.filter((issue) => issue.severity === 'warning');
  const ignored = warningTriage ? allWarnings.filter((issue) => issue.ignored) : [];
  const warnings = warningTriage ? allWarnings.filter((issue) => !issue.ignored) : allWarnings;

  const setIgnored = async (issues: SarIssue[], value: boolean) => {
    if (issues.length === 0) return;
    try {
      await ignoreIssues.mutateAsync({
        issues: issues.map((issue) => ({ path: issue.path, code: issue.code })),
        ignored: value,
      });
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };
  const showBlocking = (filter === 'all' || filter === 'blocking') && blocking.length > 0;
  const showWarnings = (filter === 'all' || filter === 'warning') && warnings.length > 0;
  const blockingGroups = showBlocking ? groupIssuesBySection(blocking, schema) : [];
  const warningGroups = showWarnings ? groupIssuesBySection(warnings, schema) : [];

  return (
    <Card className="flex flex-col gap-sm p-2.5 text-xs">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-xs text-start"
        onClick={() => setManualOpen(!open)}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-xs">
          <Icon
            icon="caret-down"
            className={cn('size-3.5 shrink-0 text-grey-secondary transition-transform', !open && '-rotate-90')}
            aria-hidden
          />
          <span className="text-2xs text-grey-secondary font-semibold uppercase">
            {t('sar:panel.agent.issues.title')}
          </span>
          {blocking.length > 0 ? (
            <Tag color="red" size="xs">
              {t('sar:panel.agent.issues.blocking', { count: blocking.length })}
            </Tag>
          ) : null}
          {warnings.length > 0 ? (
            <Tag color="orange" size="xs">
              {t('sar:panel.agent.issues.warnings', { count: warnings.length })}
            </Tag>
          ) : null}
        </div>
        <span className="text-2xs text-purple-primary shrink-0 font-medium">
          {t(open ? 'sar:panel.agent.collapse' : 'sar:panel.agent.expand')}
        </span>
      </button>

      {open ? (
        <>
          <div className="flex flex-wrap gap-1" role="group" aria-label={t('sar:panel.agent.issues.title')}>
            {(
              [
                ['all', t('sar:panel.agent.issues.all', { count: blocking.length + warnings.length })],
                ['blocking', t('sar:panel.agent.issues.blocking', { count: blocking.length })],
                ['warning', t('sar:panel.agent.issues.warnings', { count: warnings.length })],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  'h-6 cursor-pointer rounded-md px-2 text-2xs font-medium transition-colors',
                  filter === value
                    ? 'bg-purple-primary text-grey-white'
                    : 'bg-purple-background-light text-purple-primary hover:bg-purple-background',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {showBlocking ? (
            <section
              className="flex flex-col gap-1.5"
              aria-label={t('sar:panel.agent.issues.blocking', { count: blocking.length })}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-xs">
                <span className="text-2xs text-red-primary font-semibold uppercase">
                  {t('sar:panel.agent.issues.blocking', { count: blocking.length })}
                </span>
                <span className="text-2xs text-grey-secondary">{t('sar:panel.agent.issues.blocking_hint')}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {blockingGroups.map((group) => (
                  <IssueSectionDisclosure
                    key={`blocking:${group.key}`}
                    sar={sar}
                    schema={schema}
                    group={group}
                    severity="blocking"
                    defaultOpen
                    onJumpToField={onJumpToField}
                  />
                ))}
              </div>
              <Button
                variant="primary"
                size="small"
                className="self-start"
                onClick={() => {
                  const first = blocking[0];
                  if (first) onJumpToField(first.path);
                }}
              >
                {t('sar:panel.agent.issues.fix_blocking', { count: blocking.length })}
              </Button>
            </section>
          ) : null}

          {showWarnings ? (
            <section
              className={cn('flex flex-col gap-1.5', showBlocking && 'border-grey-border border-t pt-2')}
              aria-label={t('sar:panel.agent.issues.warnings', { count: warnings.length })}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-xs">
                <span className="text-2xs text-orange-primary font-semibold uppercase">
                  {t('sar:panel.agent.issues.warnings', { count: warnings.length })}
                </span>
                <span className="text-2xs text-grey-secondary">{t('sar:panel.agent.issues.warnings_hint')}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {warningGroups.map((group, index) => (
                  <IssueSectionDisclosure
                    key={`warning:${group.key}`}
                    sar={sar}
                    schema={schema}
                    group={group}
                    severity="warning"
                    defaultOpen={index === 0}
                    onJumpToField={onJumpToField}
                    onIgnore={canIgnore ? (issue) => void setIgnored([issue], true) : undefined}
                  />
                ))}
              </div>
              {canIgnore ? (
                <Button
                  variant="secondary"
                  size="small"
                  className="self-start"
                  onClick={() => void setIgnored(warnings, true)}
                >
                  {t('sar:panel.agent.issues.ignore_all', { count: warnings.length })}
                </Button>
              ) : null}
            </section>
          ) : null}

          {ignored.length > 0 && filter !== 'blocking' ? (
            <section
              className="border-grey-border flex flex-col gap-1.5 border-t pt-2"
              aria-label={t('sar:panel.agent.issues.ignored', { count: ignored.length })}
            >
              <div className="flex items-center justify-between gap-xs">
                <span className="text-2xs text-grey-secondary font-semibold uppercase">
                  {t('sar:panel.agent.issues.ignored', { count: ignored.length })}
                </span>
                <Button
                  variant="primary"
                  appearance="link"
                  size="small"
                  aria-expanded={showIgnored}
                  onClick={() => setShowIgnored((shown) => !shown)}
                >
                  {t(showIgnored ? 'sar:panel.agent.collapse' : 'sar:audit.show')}
                </Button>
              </div>
              {showIgnored ? (
                <ul className="flex flex-col gap-1">
                  {ignored.map((issue, index) => (
                    <li
                      key={`${issue.path}/${issue.code}/${index}`}
                      className="flex items-start justify-between gap-xs text-grey-secondary"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">
                          {schema ? sarPathLabel(schema, sar, issue.path) : issue.path}
                        </span>
                        {' · '}
                        {issue.message}
                      </span>
                      {canIgnore ? (
                        <Button
                          variant="secondary"
                          appearance="link"
                          size="small"
                          className="shrink-0"
                          onClick={() => void setIgnored([issue], false)}
                        >
                          {t('sar:panel.agent.issues.restore')}
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

function IssueSectionDisclosure({
  sar,
  schema,
  group,
  severity,
  defaultOpen,
  onJumpToField,
  onIgnore,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  group: IssueSectionGroup;
  severity: 'blocking' | 'warning';
  defaultOpen: boolean;
  onJumpToField: (path: string) => void;
  onIgnore?: (issue: SarIssue) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(defaultOpen);
  const heading = group.label ?? t('sar:export.blocked.other_section');

  return (
    <div className="border-grey-border bg-surface-card rounded-md border px-2 py-1.5">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-xs text-start"
        onClick={() => setOpen((prev) => !prev)}
      >
        <div className="flex min-w-0 items-center gap-xs">
          <Icon
            icon="caret-down"
            className={cn('size-3 shrink-0 text-grey-secondary transition-transform', !open && '-rotate-90')}
            aria-hidden
          />
          <span className="truncate font-medium text-grey-primary">{heading}</span>
        </div>
        <Tag color={severity === 'blocking' ? 'red' : 'orange'} size="xs">
          {group.issues.length}
        </Tag>
      </button>
      {open ? (
        <ul className="mt-1.5 flex flex-col gap-1.5">
          {group.issues.map((issue, index) => {
            const label = schema ? sarPathLabel(schema, sar, issue.path) : issue.path;
            return (
              <li
                key={`${issue.path}/${issue.code}/${index}`}
                className="border-grey-border flex items-start justify-between gap-xs border-t pt-1.5"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-1">
                    <Tag color={severity === 'blocking' ? 'red' : 'orange'} size="xs">
                      {t(severity === 'blocking' ? 'sar:draft.issue.blocking' : 'sar:draft.issue.warning')}
                    </Tag>
                    <span className="truncate font-medium text-grey-primary">{label}</span>
                  </div>
                  <ExpandableText text={issue.message} className="text-grey-secondary leading-snug" />
                </div>
                <div className="flex shrink-0 flex-col items-end">
                  <Button variant="primary" appearance="link" size="small" onClick={() => onJumpToField(issue.path)}>
                    {t('sar:export.blocked.fix')}
                  </Button>
                  {onIgnore ? (
                    <Button
                      variant="secondary"
                      appearance="link"
                      size="small"
                      aria-label={t('sar:panel.agent.issues.ignore_one', { label })}
                      onClick={() => onIgnore(issue)}
                    >
                      {t('sar:panel.agent.issues.ignore')}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
