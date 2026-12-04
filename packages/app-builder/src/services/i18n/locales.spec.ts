import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { ALL_NAMESPACES, type Namespace } from './all-namespaces';
import arPluralGaps from './ar-plural-gaps.json';
import { type en } from './resources/en';

const localesDir = join(__dirname, '../../locales');
const languages = ['en', 'fr', 'ar'] as const;
const pluralSuffix = /_(zero|one|two|few|many|other)$/;
const arabicPluralForms = ['zero', 'one', 'two', 'few', 'many', 'other'];

const flatEntries = (value: object, prefix = ''): [string, unknown][] =>
  Object.entries(value).flatMap(([key, child]) =>
    child && typeof child === 'object'
      ? flatEntries(child, `${prefix}${key}.`)
      : [[`${prefix}${key}`, child] as [string, unknown]],
  );
const readEntries = (language: string, file: string) =>
  flatEntries(JSON.parse(readFileSync(join(localesDir, language, file), 'utf8')));
const readKeys = (language: string, file: string) => readEntries(language, file).map(([key]) => key);
const files = readdirSync(join(localesDir, 'en'));

describe('locales', () => {
  it('registers the same namespace files in every language', () => {
    for (const language of languages) expect(readdirSync(join(localesDir, language))).toEqual(files);
    expect(ALL_NAMESPACES).toHaveLength(files.length);
    expectTypeOf<Namespace>().toEqualTypeOf<keyof typeof en>();
  });

  it.each(['fr', 'ar'])('keeps no %s key that en lacks', (language) => {
    const orphans = files.flatMap((file) => {
      const enKeys = new Set(readKeys('en', file));
      const enPluralBases = new Set(
        [...enKeys].filter((k) => pluralSuffix.test(k)).map((k) => k.replace(pluralSuffix, '')),
      );
      return readKeys(language, file)
        .filter((key) => !enKeys.has(key) && !enPluralBases.has(key.replace(pluralSuffix, '')))
        .map((key) => `${file}:${key}`);
    });
    expect(orphans).toEqual([]);
  });

  // i18next falls back to English, not to ar `_other`, for counts whose Arabic category is missing.
  it('gives new ar plurals every Arabic plural form', () => {
    const gaps = files.flatMap((file) => {
      const arKeys = new Set(readKeys('ar', file));
      const bases = new Set(
        readKeys('en', file)
          .filter((k) => k.endsWith('_other'))
          .map((k) => k.slice(0, -6)),
      );
      return [...bases]
        .filter((base) => !arabicPluralForms.every((form) => arKeys.has(`${base}_${form}`)))
        .map((base) => `${file.replace('.json', '')}:${base}`);
    });
    expect(gaps.sort()).toEqual(arPluralGaps);
  });

  it.each(['en', 'fr'])('counts with %s plural keys, not "match(es)"', (language) => {
    const pseudoPlurals = files.flatMap((file) =>
      readEntries(language, file)
        .filter(([, value]) => typeof value === 'string' && /\{\{/.test(value) && /\p{L}\((s|es)\)/u.test(value))
        .map(([key]) => `${file}:${key}`),
    );
    expect(pseudoPlurals).toEqual([]);
  });
});
