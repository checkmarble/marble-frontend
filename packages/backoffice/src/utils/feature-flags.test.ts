import { describe, expect, it } from 'vitest';
import { parseFeatureFlagValue, serializeFeatureFlagScope } from './feature-flags';

const ORG_A = '6f1c3a4e-0b9a-4a55-9d0e-2a5f1c9b8e01';
const ORG_B = 'a2d7e1f0-4c3b-4f6e-8a9d-7b1c2e3f4a5b';

describe('parseFeatureFlagValue', () => {
  it.each([
    ['', { kind: 'off' }],
    [' , ', { kind: 'off' }],
    ['all', { kind: 'all' }],
    // Like the backend, any "all" segment enables the flag for every organization.
    [`${ORG_A},all`, { kind: 'all' }],
    [`${ORG_A}, ${ORG_B},${ORG_A}`, { kind: 'organizations', organizationIds: [ORG_A, ORG_B] }],
  ])('reads %j', (value, expected) => {
    expect(parseFeatureFlagValue(value)).toEqual(expected);
  });
});

describe('serializeFeatureFlagScope', () => {
  it.each(['', 'all', ORG_A, `${ORG_A},${ORG_B}`])('round-trips %j', (value) => {
    expect(serializeFeatureFlagScope(parseFeatureFlagValue(value))).toBe(value);
  });
});
