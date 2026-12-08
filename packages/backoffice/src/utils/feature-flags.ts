/** The backend stores a flag as "" (off), "all", or comma-separated organization IDs. */
export type FeatureFlagScope = { kind: 'off' } | { kind: 'all' } | { kind: 'organizations'; organizationIds: string[] };

export type FeatureFlagScopeKind = FeatureFlagScope['kind'];

export function parseFeatureFlagValue(value: string): FeatureFlagScope {
  const segments = [
    ...new Set(
      value
        .split(',')
        .map((segment) => segment.trim())
        .filter(Boolean),
    ),
  ];

  if (segments.length === 0) return { kind: 'off' };
  // Mirrors the backend: any "all" segment enables the flag for every organization.
  if (segments.includes('all')) return { kind: 'all' };
  return { kind: 'organizations', organizationIds: segments };
}

export function serializeFeatureFlagScope(scope: FeatureFlagScope): string {
  switch (scope.kind) {
    case 'off':
      return '';
    case 'all':
      return 'all';
    case 'organizations':
      return scope.organizationIds.join(',');
  }
}

type FeatureFlagDescription = { label: string; description: string };

const FEATURE_FLAG_DESCRIPTIONS: Record<string, FeatureFlagDescription> = {
  ASYNC_DECISION_STORAGE: {
    label: 'Async decision storage',
    description:
      'Decisions created with async storage requested are written in the background instead of in the request transaction.',
  },
  MCP: {
    label: 'MCP server',
    description:
      'Experimental MCP server exposing analytics on POST /mcp, authenticated with an API key. The route only exists if the flag is on for at least one organization when the API starts.',
  },
};

export function describeFeatureFlag(flag: string): FeatureFlagDescription {
  return FEATURE_FLAG_DESCRIPTIONS[flag] ?? { label: flag, description: '' };
}
