import { makeQueryErrorComponent } from '@bo/components/common/ErrorComponent';
import { GridContentLoader } from '@bo/components/common/GridContentLoader';
import { SuspenseQuery } from '@bo/components/core/SuspenseQuery';
import { listOrganizationIndexesQueryOptions } from '@bo/data/organization';
import { formatIndexDefinition, INDEX_TOKEN_CLASSES } from '@bo/utils/index-definition';
import type { ClientDbIndexDto } from 'marble-api/generated/backoffice-api';
import { Highlight } from 'prism-react-renderer';
import { cn, Tag, type TagProps, Typo } from 'ui-design-system';

const ErrorComponent = makeQueryErrorComponent(<span>Something went wrong while fetching organization indexes</span>);

const STATUS_LABELS: Record<ClientDbIndexDto['status'], string> = {
  valid: 'Valid',
  in_progress: 'In progress',
  failed: 'Failed',
};

const STATUS_TAG_COLORS: Record<ClientDbIndexDto['status'], TagProps['color']> = {
  valid: 'green',
  in_progress: 'orange',
  failed: 'red',
};

const formatBytes = (bytes: number) => {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`;
};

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
  const countByStatus = (status: ClientDbIndexDto['status']) => indexes.filter((idx) => idx.status === status).length;

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-wrap gap-md text-s">
        <span>{indexes.length} indexes</span>
        <span>{countByStatus('valid')} valid</span>
        <span>{countByStatus('in_progress')} in progress</span>
        <span>{countByStatus('failed')} failed</span>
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
        <Tag color={STATUS_TAG_COLORS[index.status]} size="small">
          {STATUS_LABELS[index.status]}
        </Tag>
      </div>
      <div className="p-md text-s">
        {index.status === 'in_progress' ? (
          <div className="flex flex-col gap-xs">
            <span>
              {index.phase ?? 'Building'}
              {index.percent_done !== null && index.percent_done !== undefined ? ` · ${index.percent_done}%` : null}
            </span>
            {index.percent_done !== null && index.percent_done !== undefined ? (
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-grey-background"
                role="progressbar"
                aria-label={`Build progress ${index.percent_done}%`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={index.percent_done}
              >
                <div className="h-full rounded-full bg-orange-primary" style={{ width: `${index.percent_done}%` }} />
              </div>
            ) : null}
          </div>
        ) : (
          <span className="text-grey-secondary">—</span>
        )}
      </div>
      <div className="p-md text-s tabular-nums">{formatBytes(index.size_bytes)}</div>
      <div className="p-md text-s tabular-nums">{index.scans}</div>
    </div>
  );
};

const IndexDefinitionCode = ({ definition }: { definition: string }) => {
  const code = formatIndexDefinition(definition);

  return (
    <Highlight code={code} language="sql">
      {({ tokens, getTokenProps }) => (
        <pre className="mt-xs rounded-sm bg-surface-page p-sm font-mono text-xs break-all whitespace-pre-wrap text-grey-primary">
          {tokens.map((line, lineIndex) => (
            <div key={lineIndex}>
              {line.map((token, tokenIndex) => {
                const { children } = getTokenProps({ token, key: tokenIndex });
                const typeClasses = token.types.map((type) => INDEX_TOKEN_CLASSES[type]);
                return (
                  <span key={tokenIndex} className={cn(typeClasses)}>
                    {children}
                  </span>
                );
              })}
            </div>
          ))}
        </pre>
      )}
    </Highlight>
  );
};
