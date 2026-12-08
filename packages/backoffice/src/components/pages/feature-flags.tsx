import { makeQueryErrorComponent } from '@bo/components/common/ErrorComponent';
import { SuspenseQuery } from '@bo/components/core/SuspenseQuery';
import { listFeatureFlagsQueryOptions, replaceFeatureFlags } from '@bo/data/feature-flags';
import { listOrganizationsQueryOptions } from '@bo/data/organization';
import {
  describeFeatureFlag,
  type FeatureFlagScope,
  type FeatureFlagScopeKind,
  parseFeatureFlagValue,
  serializeFeatureFlagScope,
} from '@bo/utils/feature-flags';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import type { OrganizationDto } from 'marble-api';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, MenuCommand, RadioGroup, RadioGroupItem, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

const FeatureFlagsError = makeQueryErrorComponent(
  <span className="text-grey-secondary text-s">Could not load feature flags.</span>,
);

const SCOPE_KINDS: FeatureFlagScopeKind[] = ['off', 'all', 'organizations'];

const SCOPE_LABELS: Record<FeatureFlagScopeKind, string> = {
  off: 'Off',
  all: 'All organizations',
  organizations: 'Selected organizations',
};

const isScopeKind = (value: string): value is FeatureFlagScopeKind => SCOPE_KINDS.some((kind) => kind === value);

export function FeatureFlagsPage() {
  return (
    <div className="flex flex-col gap-lg pb-xl">
      <div className="flex flex-col gap-xs">
        <Typo variant="title1">Feature flags</Typo>
        <p className="text-grey-secondary text-s">
          Turn backend feature flags on for every organization or for a chosen few.
        </p>
      </div>

      <div className="border-yellow-primary bg-surface-card text-grey-primary flex gap-sm rounded-md border p-md text-s">
        <Icon icon="restart-alt" className="text-yellow-primary size-5 shrink-0" />
        <div className="flex flex-col gap-2xs">
          <span className="font-medium">Changes apply after the API and workers restart.</span>
          <span className="text-grey-secondary">
            The backend reads these values at startup. An <code className="font-mono">ENABLE_&lt;FLAG&gt;</code>{' '}
            environment variable on a deployment overrides what is set here.
          </span>
        </div>
      </div>

      <SuspenseQuery
        query={listFeatureFlagsQueryOptions()}
        fallback={<FeatureFlagsSkeleton />}
        errorComponent={FeatureFlagsError}
      >
        {(flags) => (
          <SuspenseQuery
            query={listOrganizationsQueryOptions()}
            fallback={<FeatureFlagsSkeleton />}
            errorComponent={FeatureFlagsError}
          >
            {(organizations) => <FeatureFlagsList flags={flags} organizations={organizations} />}
          </SuspenseQuery>
        )}
      </SuspenseQuery>
    </div>
  );
}

function FeatureFlagsList({
  flags,
  organizations,
}: {
  flags: Record<string, string>;
  organizations: OrganizationDto[];
}) {
  const entries = Object.entries(flags).sort(([a], [b]) => a.localeCompare(b));
  const sortedOrganizations = [...organizations].sort((a, b) => a.name.localeCompare(b.name));
  const organizationsById = new Map(organizations.map((org) => [org.id, org]));

  if (entries.length === 0) {
    return (
      <div className="border-grey-border bg-surface-card flex flex-col items-center gap-xs rounded-lg border border-dashed p-2xl text-center">
        <Typo variant="subtitle1">No feature flags</Typo>
        <p className="text-grey-secondary text-s">The backend does not expose any flag that can be set here.</p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-md">
      {entries.map(([flag, value]) => (
        // Remount when the stored value changes so the draft restarts from it.
        <FeatureFlagCard
          key={`${flag}:${value}`}
          flag={flag}
          value={value}
          flags={flags}
          organizations={sortedOrganizations}
          organizationsById={organizationsById}
        />
      ))}
    </ul>
  );
}

function FeatureFlagCard({
  flag,
  value,
  flags,
  organizations,
  organizationsById,
}: {
  flag: string;
  value: string;
  flags: Record<string, string>;
  organizations: OrganizationDto[];
  organizationsById: Map<string, OrganizationDto>;
}) {
  const { label, description } = describeFeatureFlag(flag);
  const storedScope = parseFeatureFlagValue(value);
  const storedIds = storedScope.kind === 'organizations' ? storedScope.organizationIds : [];

  const [kind, setKind] = useState<FeatureFlagScopeKind>(storedScope.kind);
  // Kept while switching kinds so going back to "Selected organizations" restores the list.
  const [selectedIds, setSelectedIds] = useState<string[]>(storedIds);

  const draftScope: FeatureFlagScope = kind === 'organizations' ? { kind, organizationIds: selectedIds } : { kind };
  const draftValue = serializeFeatureFlagScope(draftScope);
  const isDirty = draftValue !== serializeFeatureFlagScope(storedScope);
  // An empty organization list would serialize to "" and silently switch the flag off.
  const canSave = isDirty && (kind !== 'organizations' || selectedIds.length > 0);

  const queryClient = useQueryClient();
  const mutation = useMutation(replaceFeatureFlags());
  // One save at a time across all cards, so no payload is built from a map another save is replacing.
  const isSavingAnyFlag = useIsMutating({ mutationKey: ['feature-flags'] }) > 0;

  const discard = () => {
    setKind(storedScope.kind);
    setSelectedIds(storedIds);
  };

  const save = () => {
    const { queryKey } = listFeatureFlagsQueryOptions();
    const latestFlags = queryClient.getQueryData(queryKey) ?? flags;
    mutation.mutate(
      // The PUT endpoint replaces every stored flag, so one change must carry all the others.
      { flags: { ...latestFlags, [flag]: draftValue } },
      {
        onSuccess: (savedFlags) => {
          queryClient.setQueryData(queryKey, savedFlags);
          toast.success(`${label} saved. Restart the API and workers to apply it.`);
        },
        onError: (error) => {
          if (isRedirect(error)) return;
          toast.error(`Could not save ${label}.`);
        },
      },
    );
  };

  const toggleOrganization = (orgId: string) =>
    setSelectedIds((current) => (current.includes(orgId) ? current.filter((id) => id !== orgId) : [...current, orgId]));

  return (
    <li className="bg-surface-card border-grey-border flex flex-col gap-md rounded-lg border p-md">
      <div className="flex flex-wrap items-start justify-between gap-md">
        <div className="flex min-w-0 flex-col gap-xs">
          <div className="flex flex-wrap items-center gap-sm">
            <span className="text-grey-primary text-s font-medium">{label}</span>
            <Tag size="small" color="grey" appearance="monospace">
              {flag}
            </Tag>
          </div>
          {description ? <p className="text-grey-secondary max-w-180 text-xs">{description}</p> : null}
        </div>
        <ScopeTag scope={storedScope} />
      </div>

      <RadioGroup
        value={kind}
        onValueChange={(next) => {
          if (isScopeKind(next)) setKind(next);
        }}
        aria-label={`${label} scope`}
      >
        {SCOPE_KINDS.map((scopeKind) => (
          <RadioGroupItem key={scopeKind} value={scopeKind}>
            {SCOPE_LABELS[scopeKind]}
          </RadioGroupItem>
        ))}
      </RadioGroup>

      {kind === 'organizations' ? (
        <div className="flex flex-col gap-sm">
          {/* The picker comes first so its popover stays anchored while chips are added. */}
          <div className="flex flex-wrap items-center gap-xs">
            <OrganizationPicker organizations={organizations} selectedIds={selectedIds} onToggle={toggleOrganization} />
            {selectedIds.map((orgId) => (
              <OrganizationChip
                key={orgId}
                orgId={orgId}
                organization={organizationsById.get(orgId)}
                onRemove={() => toggleOrganization(orgId)}
              />
            ))}
          </div>
          {selectedIds.length === 0 ? (
            <span className="text-grey-secondary text-xs">Pick at least one organization, or switch the flag off.</span>
          ) : null}
        </div>
      ) : null}

      {isDirty ? (
        <div className="border-grey-border flex flex-wrap items-center justify-between gap-sm border-t pt-md">
          <span className="text-grey-secondary text-xs">
            <ScopeSummary scope={storedScope} /> → <ScopeSummary scope={draftScope} />
          </span>
          <div className="flex items-center gap-sm">
            <Button variant="secondary" size="small" onClick={discard} disabled={mutation.isPending}>
              Discard
            </Button>
            <Button variant="primary" size="small" onClick={save} disabled={!canSave || isSavingAnyFlag}>
              {mutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

function scopeSummary(scope: FeatureFlagScope) {
  if (scope.kind !== 'organizations') return SCOPE_LABELS[scope.kind];
  const count = scope.organizationIds.length;
  return count === 1 ? '1 organization' : `${count} organizations`;
}

function ScopeSummary({ scope }: { scope: FeatureFlagScope }) {
  return <span className="text-grey-primary font-medium">{scopeSummary(scope)}</span>;
}

function ScopeTag({ scope }: { scope: FeatureFlagScope }) {
  const color = scope.kind === 'off' ? 'grey' : scope.kind === 'all' ? 'green' : 'purple';
  return (
    <Tag size="small" color={color}>
      {scopeSummary(scope)}
    </Tag>
  );
}

function OrganizationChip({
  orgId,
  organization,
  onRemove,
}: {
  orgId: string;
  organization: OrganizationDto | undefined;
  onRemove: () => void;
}) {
  const name = organization?.name ?? 'Unknown organization';

  return (
    <Tag size="small" color={organization ? 'white' : 'yellow'} className="pe-xs" title={orgId}>
      {name}
      {organization ? null : <span className="text-grey-secondary font-mono">{orgId.slice(0, 8)}</span>}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name}`}
        className="text-grey-secondary hover:text-grey-primary rounded-full transition-colors"
      >
        <Icon icon="cross" className="size-4" />
      </button>
    </Tag>
  );
}

function OrganizationPicker({
  organizations,
  selectedIds,
  onToggle,
}: {
  organizations: OrganizationDto[];
  selectedIds: string[];
  onToggle: (orgId: string) => void;
}) {
  return (
    <MenuCommand.Menu persistOnSelect>
      <MenuCommand.Trigger>
        <Button variant="secondary" size="small">
          <Icon icon="plus" className="size-4" />
          Add organization
        </Button>
      </MenuCommand.Trigger>
      <MenuCommand.Content sideOffset={4} align="start" className="w-80">
        <MenuCommand.Combobox placeholder="Search organizations" />
        <MenuCommand.List className="max-h-72">
          {organizations.map((org) => {
            const selected = selectedIds.includes(org.id);
            return (
              <MenuCommand.Item key={org.id} value={`${org.name} ${org.id}`} onSelect={() => onToggle(org.id)}>
                <span className="flex w-full items-center justify-between gap-sm">
                  <span className="truncate">{org.name}</span>
                  {selected ? <Icon icon="tick" className="text-purple-primary size-4 shrink-0" /> : null}
                </span>
              </MenuCommand.Item>
            );
          })}
          <MenuCommand.Empty>No organization found</MenuCommand.Empty>
        </MenuCommand.List>
      </MenuCommand.Content>
    </MenuCommand.Menu>
  );
}

function FeatureFlagsSkeleton() {
  return (
    <ul className="flex flex-col gap-md">
      {Array.from({ length: 2 }).map((_, index) => (
        <li key={index} className="bg-surface-card border-grey-border flex flex-col gap-md rounded-lg border p-md">
          <div className="flex flex-col gap-xs">
            <div className="bg-grey-background-light h-3.5 w-48 animate-pulse rounded" />
            <div className="bg-grey-background-light h-2.5 w-96 max-w-full animate-pulse rounded" />
          </div>
          <div className="bg-grey-background-light h-8 w-80 max-w-full animate-pulse rounded-lg" />
        </li>
      ))}
    </ul>
  );
}
