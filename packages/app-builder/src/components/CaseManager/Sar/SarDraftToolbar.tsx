import { ShortcutButton } from '@app-builder/components/Shortcuts/ShortcutButton';
import { findSarDraftRows, type SarDraft } from '@app-builder/models/sar-draft';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, cn, Input, Switch } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { type SarDraftIssueFilter } from './SarDraftContext';
import { normalizeSearch, type SarDraftFindItem } from './sarDraftReview';

export function DraftToolbar({
  draft,
  findItems,
  readyCount,
  totalCount,
  selectedCount,
  onAcceptSelection,
  onClearSelection,
  toReviewOnly,
  onToReviewOnlyChange,
  issueFilter,
  onToggleIssueFilter,
  highConfidenceCount,
  onAcceptHighConfidence,
  unreviewed,
  onAcceptAll,
  bulkBusy,
  readOnly,
  onJump,
}: {
  draft: SarDraft;
  findItems: readonly SarDraftFindItem[];
  readyCount: number;
  totalCount: number;
  selectedCount: number;
  onAcceptSelection: () => void;
  onClearSelection: () => void;
  toReviewOnly: boolean;
  onToReviewOnlyChange: (value: boolean) => void;
  issueFilter: SarDraftIssueFilter;
  onToggleIssueFilter: (filter: Exclude<SarDraftIssueFilter, 'all'>) => void;
  highConfidenceCount: number;
  onAcceptHighConfidence: () => void;
  unreviewed: number;
  onAcceptAll: () => void;
  bulkBusy: boolean;
  readOnly: boolean;
  onJump: (path: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed === '') return [];
    const normalized = normalizeSearch(trimmed);
    const directRowPaths = new Set(findSarDraftRows(draft.rows, trimmed).map((row) => row.path));
    return findItems
      .filter((item) => item.searchText.includes(normalized) || directRowPaths.has(item.path))
      .slice(0, 10);
  }, [draft.rows, findItems, query]);

  const activeHighlight = matches.length === 0 ? 0 : Math.min(highlightedIndex, matches.length - 1);
  const showResults = dropdownOpen && query.trim() !== '';

  const selectMatch = (path: string) => {
    setQuery('');
    setDropdownOpen(false);
    setHighlightedIndex(0);
    onJump(path);
  };

  const factsBlocking = draft.sections.reduce((sum, section) => sum + section.blocking, 0);
  const factsWarnings = draft.sections.reduce((sum, section) => sum + section.warnings, 0);

  return (
    <div className="border-purple-background bg-purple-background-light flex flex-col gap-sm rounded-lg border p-sm">
      <div className="flex flex-wrap items-center gap-sm">
        <span className="text-s text-purple-primary font-medium">
          {t('sar:draft.summary_ready', { ready: readyCount, total: totalCount })}
        </span>
        <div className="flex flex-wrap items-center gap-xs">
          <button
            type="button"
            aria-pressed={issueFilter === 'blocking'}
            onClick={() => onToggleIssueFilter('blocking')}
            className={cn(
              'rounded-full border px-sm py-0.5 text-xs font-medium transition-colors',
              issueFilter === 'blocking'
                ? 'border-red-primary bg-red-primary text-white'
                : factsBlocking > 0
                  ? 'border-red-primary bg-surface-card text-red-primary hover:bg-red-background'
                  : 'border-grey-border bg-surface-card text-grey-secondary hover:border-purple-border',
            )}
          >
            {t('sar:draft.filter.blocking', { count: factsBlocking })}
          </button>
          <button
            type="button"
            aria-pressed={issueFilter === 'warnings'}
            onClick={() => onToggleIssueFilter('warnings')}
            className={cn(
              'rounded-full border px-sm py-0.5 text-xs font-medium transition-colors',
              issueFilter === 'warnings'
                ? 'border-orange-primary bg-orange-primary text-white'
                : factsWarnings > 0
                  ? 'border-orange-primary bg-surface-card text-orange-primary hover:bg-orange-background'
                  : 'border-grey-border bg-surface-card text-grey-secondary hover:border-purple-border',
            )}
          >
            {t('sar:draft.filter.warnings', { count: factsWarnings })}
          </button>
        </div>
        <div className="flex items-center gap-xs">
          <label className="flex items-center gap-xs text-s">
            <Switch checked={toReviewOnly} onCheckedChange={onToReviewOnlyChange} />
            {t('sar:draft.to_review_filter')}
          </label>
          {draft.toReview > 0 ? <span className="text-xs text-grey-secondary">({draft.toReview})</span> : null}
        </div>
        {!readOnly && unreviewed > 0 ? (
          <div className="ms-auto flex flex-wrap items-center gap-xs">
            {highConfidenceCount > 0 ? (
              <Button variant="primary" size="small" disabled={bulkBusy} onClick={onAcceptHighConfidence}>
                <Icon icon="tick" className="size-4" />
                {t('sar:draft.bulk.accept_high', { count: highConfidenceCount })}
              </Button>
            ) : null}
            <Button
              data-test="sar-accept-all"
              variant="secondary"
              size="small"
              disabled={bulkBusy}
              onClick={onAcceptAll}
            >
              <Icon icon="tick" className="size-4" />
              {t('sar:draft.bulk.accept_all', { count: unreviewed })}
            </Button>
          </div>
        ) : null}
      </div>
      {selectedCount > 0 ? (
        <div className="flex flex-wrap items-center gap-sm">
          <span className="text-s font-medium">{t('sar:draft.selection.count', { count: selectedCount })}</span>
          <ShortcutButton
            data-test="sar-selection-accept"
            tone="primary"
            size="small"
            hotkeys={['Enter']}
            aria-keyshortcuts="Enter"
            disabled={bulkBusy}
            onClick={onAcceptSelection}
          >
            <Icon icon="tick" className="size-4" />
            {t('sar:draft.selection.accept')}
          </ShortcutButton>
          <ShortcutButton
            tone="neutral"
            size="small"
            hotkeys={['Shift+A']}
            aria-keyshortcuts="Shift+A"
            onClick={onClearSelection}
          >
            {t('sar:draft.selection.clear')}
          </ShortcutButton>
        </div>
      ) : null}
      <div
        ref={searchContainerRef}
        className="relative"
        onBlur={(event) => {
          if (!searchContainerRef.current?.contains(event.relatedTarget)) {
            setDropdownOpen(false);
          }
        }}
      >
        <Input
          id={SAR_DRAFT_FIND_ID}
          size="medium"
          type="search"
          aria-keyshortcuts="/"
          aria-label={t('sar:draft.find.label')}
          aria-expanded={showResults}
          placeholder={t('sar:draft.find.placeholder')}
          startAdornment="search"
          value={query}
          onFocus={() => {
            if (query.trim() !== '') setDropdownOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setDropdownOpen(true);
            setHighlightedIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && showResults && matches.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              setHighlightedIndex((index) => (index + 1) % matches.length);
            } else if (e.key === 'ArrowUp' && showResults && matches.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              setHighlightedIndex((index) => (index - 1 + matches.length) % matches.length);
            } else if (e.key === 'Enter' && showResults && matches.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              const selectedMatch = matches[activeHighlight];
              if (selectedMatch) selectMatch(selectedMatch.path);
            } else if (e.key === 'Escape' && (query !== '' || dropdownOpen)) {
              e.preventDefault();
              e.stopPropagation();
              setQuery('');
              setDropdownOpen(false);
              setHighlightedIndex(0);
            }
          }}
        />
        {showResults ? (
          <ul
            aria-label={t('sar:draft.find.results')}
            className="border-grey-border bg-surface-card absolute inset-x-0 top-full z-10 mt-xs flex max-h-80 flex-col overflow-y-auto rounded-md border p-xs shadow-md"
          >
            {matches.length === 0 ? (
              <li className="text-s text-grey-secondary p-sm">{t('sar:draft.find.none')}</li>
            ) : (
              matches.map((item, index) => (
                <li key={item.path}>
                  <button
                    type="button"
                    data-highlighted={index === activeHighlight ? 'true' : undefined}
                    className={cn(
                      'hover:bg-purple-background-light flex w-full flex-col items-start rounded-sm p-sm text-start',
                      index === activeHighlight && 'bg-purple-background-light',
                    )}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectMatch(item.path)}
                  >
                    <span className="text-s">{item.label}</span>
                    <span className="text-2xs text-grey-secondary">
                      {item.sectionLabel} · {item.path}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

export const SAR_DRAFT_FIND_ID = 'sar-draft-find';
