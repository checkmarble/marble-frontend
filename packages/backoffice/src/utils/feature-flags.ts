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
