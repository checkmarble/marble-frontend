import { type TenantOidcConfiguration } from '@app-builder/models/tenant-oidc';
import { describe, expect, it } from 'vitest';
import {
  canEnableSso,
  hasOfflineAccess,
  isEmailDomainVerified,
  isRecoveryKeyRequired,
  toSsoConnection,
  toSsoFormValues,
} from './sso-form';

const saved: TenantOidcConfiguration = {
  issuer: 'https://idp.example.com',
  clientId: 'client-1',
  scopes: ['openid', 'profile', 'email'],
  extraParams: { prompt: 'login', hd: 'example.com' },
  emailClaim: '',
  ssoEnabled: true,
};
const off = { ...saved, ssoEnabled: false };
const fresh = { ...toSsoFormValues(null), issuer: 'https://idp.example.com', clientId: 'c', clientSecret: 's' };
const tested = toSsoConnection(fresh);

type Gate = Parameters<typeof canEnableSso>[0];
const enable = (values: Gate['values'], gate: Partial<Gate> = {}) =>
  canEnableSso({ values, configuration: null, testedConnection: null, recoveryKeyRequired: false, ...gate });

describe('sso-form', () => {
  const cases: [string, () => boolean, boolean][] = [
    ['enable: a new configuration without a test', () => enable(fresh), false],
    ['enable: the tested connection', () => enable(fresh, { testedConnection: tested }), true],
    [
      'enable: a secret edited after the test',
      () => enable({ ...fresh, clientSecret: 's2' }, { testedConnection: tested }),
      false,
    ],
    [
      'enable: scopes edited after the test',
      () => enable({ ...fresh, scopes: 'openid profile email offline_access' }, { testedConnection: tested }),
      false,
    ],
    [
      'enable: an enabled saved configuration, unchanged',
      () => enable(toSsoFormValues(saved), { configuration: saved }),
      true,
    ],
    [
      'enable: the same configuration with empty scopes and reordered params',
      () =>
        enable(
          { ...toSsoFormValues(saved), scopes: '', extraParams: 'hd=example.com\nprompt=login' },
          { configuration: saved },
        ),
      true,
    ],
    [
      'enable: an enabled saved configuration with a typed secret',
      () => enable({ ...toSsoFormValues(saved), clientSecret: 'new' }, { configuration: saved }),
      false,
    ],
    [
      'enable: a disabled saved configuration, untested',
      () => enable(toSsoFormValues(off), { configuration: off }),
      false,
    ],
    [
      'enable: a tested connection while a recovery key is required',
      () => enable(fresh, { testedConnection: tested, recoveryKeyRequired: true }),
      false,
    ],
    [
      'recovery key required: none yet, SSO off',
      () => isRecoveryKeyRequired({ recoveryKeys: [], canCreateRecoveryKey: true, configuration: off }),
      true,
    ],
    [
      'recovery key required: one exists',
      () => isRecoveryKeyRequired({ recoveryKeys: [{}], canCreateRecoveryKey: true, configuration: off }),
      false,
    ],
    [
      'recovery key required: SSO already on',
      () => isRecoveryKeyRequired({ recoveryKeys: [], canCreateRecoveryKey: true, configuration: saved }),
      false,
    ],
    [
      'recovery key required: unreadable list',
      () => isRecoveryKeyRequired({ recoveryKeys: null, canCreateRecoveryKey: true, configuration: off }),
      false,
    ],
    [
      'recovery key required: no permission to create keys',
      () => isRecoveryKeyRequired({ recoveryKeys: [], canCreateRecoveryKey: false, configuration: off }),
      false,
    ],
    ['offline_access: the whole scope', () => hasOfflineAccess('openid offline_access email'), true],
    ['offline_access: a scope containing it', () => hasOfflineAccess('openid offline_access_x'), false],
    ['verified domain: any case', () => isEmailDomainVerified('ada@Example.com', ['EXAMPLE.COM']), true],
    ['verified domain: a subdomain', () => isEmailDomainVerified('ada@sub.example.com', ['example.com']), false],
  ];
  it.each(cases)('%s', (_, check, expected) => {
    expect(check()).toBe(expected);
  });
});
