import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, cn } from 'ui-design-system';

export function truncateAtWordBoundary(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const slice = text.slice(0, limit);
  const lastSpace = slice.lastIndexOf(' ');
  const clipped = lastSpace > Math.floor(limit * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${clipped.trimEnd()}…`;
}

export function ExpandableText({ text, limit = 140, className }: { text: string; limit?: number; className?: string }) {
  const { t } = useTranslation(['sar']);
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > limit;
  const shown = isLong && !expanded ? truncateAtWordBoundary(text, limit) : text;

  return (
    <div className="flex flex-col gap-0.5">
      <p className={cn('break-words', className)}>{shown}</p>
      {isLong ? (
        <Button
          variant="primary"
          appearance="link"
          size="small"
          aria-expanded={expanded}
          className="self-start"
          onClick={() => setExpanded((open) => !open)}
        >
          {t(expanded ? 'sar:export.blocked.show_less' : 'sar:export.blocked.show_more')}
        </Button>
      ) : null}
    </div>
  );
}
