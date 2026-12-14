import { describe, expect, it } from 'vitest';
import { isClientSecretRequired, parseExtraParams, parseScopes } from './oidc-params';

describe('oidc-params', () => {
  const saved = { issuer: 'https://login.example.com', clientId: 'marble' };

  const cases: [string, () => unknown, unknown][] = [
    ['scopes split on spaces and commas', () => parseScopes(' openid,profile  email '), ['openid', 'profile', 'email']],
    ['no scopes', () => parseScopes(''), []],
    [
      'extra params, one key=value per line',
      () => parseExtraParams('prompt = login\n\nhd=example.com=x'),
      { prompt: 'login', hd: 'example.com=x' },
    ],
    ['an extra param without a value', () => parseExtraParams('prompt'), null],
    ['an extra param without a key', () => parseExtraParams('=login'), null],
    ['a secret for a new configuration', () => isClientSecretRequired(null, saved), true],
    [
      'no secret while the trimmed issuer and client ID are unchanged',
      () => isClientSecretRequired(saved, { issuer: ' https://login.example.com ', clientId: 'marble ' }),
      false,
    ],
    [
      'a secret for another issuer',
      () => isClientSecretRequired(saved, { ...saved, issuer: 'https://other.example.com' }),
      true,
    ],
    ['a secret for another client ID', () => isClientSecretRequired(saved, { ...saved, clientId: 'other' }), true],
  ];
  it.each(cases)('%s', (_, read, expected) => {
    expect(read()).toEqual(expected);
  });
});
