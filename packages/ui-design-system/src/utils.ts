// biome-ignore lint/style/noRestrictedImports: cn is built on clsx
import { type ClassValue, clsx } from 'clsx';
// biome-ignore lint/style/noRestrictedImports: cn is built on tailwind-merge
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
  override: {
    classGroups: {
      'font-size': [
        'text-2xs',
        'text-xs',
        'text-s',
        'text-r',
        'text-m',
        'text-l',
        'text-2xl', // Old ones

        'text-h1',
        'text-h2',
        'text-default',
        'text-small',
        'text-tiny', // New ones
      ],
    },
  },
  extend: {
    theme: {
      spacing: ['3xl', '2xl', 'xl', 'lg', 'md', 'sm', 'xs', '2xs'],
    },
  },
});

export const cn = (...classLists: ClassValue[]) => twMerge(clsx(classLists));

export const assertValue = <T>(value: T | undefined, msg: string): T => {
  if (value !== undefined) {
    return value;
  }
  throw new Error(msg);
};
