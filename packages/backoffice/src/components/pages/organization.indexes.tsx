import { makeQueryErrorComponent } from '@bo/components/common/ErrorComponent';
import { GridContentLoader } from '@bo/components/common/GridContentLoader';
import { SuspenseQuery } from '@bo/components/core/SuspenseQuery';
import { listOrganizationIndexesQueryOptions } from '@bo/data/organization';
import { formatIndexDefinition, INDEX_TOKEN_CLASSES } from '@bo/utils/index-definition';
import type { ClientDbIndexDto } from 'marble-api/generated/backoffice-api';
import { Highlight } from 'prism-react-renderer';
import * as R from 'remeda';
import { cn, Tag, type TagProps, Typo } from 'ui-design-system';

const ErrorComponent = makeQueryErrorComponent(<span>Something went wrong while fetching organization indexes</span>);

const STATUS_DISPLAY = {
  valid: { label: 'Valid', color: 'green' },
  in_progress: { label: 'In progress', color: 'orange' },
  failed: { label: 'Failed', color: 'red' },
} satisfies Record<ClientDbIndexDto['status'], { label: string; color: TagProps['color'] }>;

// Decimal units, matching the SI definitions Intl uses for these unit identifiers.
// The short form of 'byte' is "byte" whatever the count in English, hence the long form for it.
const BYTE_FORMATTERS = (['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const).map(
  (unit) =>
    new Intl.NumberFormat('en', {
      style: 'unit',
      unit,
      unitDisplay: unit === 'byte' ? 'long' : 'short',
      maximumFractionDigits: 1,
    }),
);

const formatBytes = (bytes: number) => {
  const exponent = bytes > 0 ? Math.min(Math.floor(Math.log10(bytes) / 3), BYTE_FORMATTERS.length - 1) : 0;
  return BYTE_FORMATTERS[exponent]!.format(bytes / 1000 ** exponent);
};

const countFormatter = new Intl.NumberFormat('en');

export const OrganizationIndexesPage = ({ orgId }: { orgId: string }) => {
  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-col gap-xs">
        <Typo variant="title2">Indexes</Typo>
        <p className="text-grey-secondary text-s">
          Every index in this organization's client schema, with its build status. Scan counts are cumulative since the
          last statistics reset. Reload the page to refresh.
        </p>
      </div>
      <SuspenseQuery
        query={listOrganizationIndexesQueryOptions(orgId)}
        fallback={<GridContentLoader />}
        errorComponent={ErrorComponent}
      >
        {(indexes) => <IndexesTable indexes={indexes} />}
      </SuspenseQuery>
    </div>
  );
};

const IndexesTable = ({ indexes }: { indexes: ClientDbIndexDto[] }) => {
  const countsByStatus = R.countBy(indexes, (idx) => idx.status);

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-wrap gap-md text-s">
        <span>{indexes.length} indexes</span>
        {R.entries(STATUS_DISPLAY).map(([status, { label }]) => (
          <span key={status}>
            {countsByStatus[status] ?? 0} {label.toLowerCase()}
          </span>
        ))}
      </div>

      {indexes.length === 0 ? (
        <div className="rounded-md border border-grey-border bg-surface-page p-md text-s text-grey-secondary">
          This organization's client schema has no indexes.
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_minmax(0,1fr)_auto_auto] rounded-md border border-grey-border bg-surface-card">
          <div className="grid grid-cols-subgrid col-span-full items-center border-b border-grey-border font-medium">
            <div className="p-md">Index</div>
            <div className="p-md">Table</div>
            <div className="p-md">Status</div>
            <div className="p-md">Progress</div>
            <div className="p-md">Size</div>
            <div className="p-md">Scans</div>
          </div>
          {indexes.map((idx) => (
            <IndexRow key={idx.name} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
};

const IndexRow = ({ index }: { index: ClientDbIndexDto }) => {
  const { label, color } = STATUS_DISPLAY[index.status];

  return (
    <div className="grid grid-cols-subgrid col-span-full items-start border-b border-grey-border last:border-b-0 hover:bg-surface-row-hover">
      <div className="flex min-w-0 flex-col gap-xs p-md">
        <span className="truncate font-mono text-s" title={index.name}>
          {index.name}
        </span>
        <details className="text-xs text-grey-secondary">
          <summary className="cursor-pointer">Definition{index.is_unique ? ' (unique)' : ''}</summary>
          <IndexDefinitionCode definition={index.definition} />
        </details>
      </div>
      <div className="p-md text-s">{index.table_name}</div>
      <div className="p-md">
        <Tag color={color} size="small">
          {label}
        </Tag>
      </div>
      <div className="p-md text-s">
        {index.status === 'in_progress' ? (
          <IndexBuildProgress phase={index.phase} percentDone={index.percent_done} />
        ) : (
          <span className="text-grey-secondary">—</span>
        )}
      </div>
      <div className="p-md text-s tabular-nums">{formatBytes(index.size_bytes)}</div>
      <div className="p-md text-s tabular-nums">{countFormatter.format(index.scans)}</div>
    </div>
  );
};

const IndexBuildProgress = ({ phase, percentDone }: { phase?: string | null; percentDone?: number | null }) => {
  const hasPercent = percentDone !== null && percentDone !== undefined;

  return (
    <div className="flex flex-col gap-xs">
      <span>
        {phase ?? 'Building'}
        {hasPercent ? ` · ${percentDone}%` : null}
      </span>
      {hasPercent ? (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-grey-background"
          role="progressbar"
          aria-label={`Build progress ${percentDone}%`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentDone}
        >
          <div className="h-full rounded-full bg-orange-primary" style={{ width: `${percentDone}%` }} />
        </div>
      ) : null}
    </div>
  );
};

const IndexDefinitionCode = ({ definition }: { definition: string }) => {
  return (
    <Highlight code={formatIndexDefinition(definition)} language="sql">
      {({ tokens }) => (
        <pre className="mt-xs rounded-sm bg-surface-page p-sm font-mono text-xs break-all whitespace-pre-wrap text-grey-primary">
          {tokens.map((line, lineIndex) => (
            <div key={lineIndex}>
              {line.map((token, tokenIndex) => (
                <span key={tokenIndex} className={cn(token.types.map((type) => INDEX_TOKEN_CLASSES[type]))}>
                  {token.content}
                </span>
              ))}
            </div>
          ))}
        </pre>
      )}
    </Highlight>
  );
};
