import {
  type CreateOfflineLicenseInput,
  createLicenseFn,
  createOfflineLicenseFn,
  getLicensesFn,
  type LicensePayload,
  listOfflineLicensesFn,
  type UpdateLicenseInput,
  updateLicenseFn,
} from '@bo/server-fns/licenses';
import { mutationOptions, queryOptions } from '@tanstack/react-query';

// ------- Queries -------

export const listLicensesQueryOptions = () =>
  queryOptions({
    queryKey: ['licenses'],
    queryFn: getLicensesFn,
  });

export const listOfflineLicensesQueryOptions = (licenseId: string) =>
  queryOptions({
    queryKey: ['licenses', licenseId, 'offline'],
    queryFn: () => listOfflineLicensesFn({ data: { licenseId } }),
  });

// -------- Mutations --------

export const createLicense = () =>
  mutationOptions({
    mutationFn: (payload: LicensePayload) => createLicenseFn({ data: payload }),
    meta: {
      invalidates: () => [['licenses']],
    },
  });

export const updateLicense = () =>
  mutationOptions({
    mutationFn: (payload: UpdateLicenseInput) => updateLicenseFn({ data: payload }),
    meta: {
      invalidates: () => [['licenses']],
    },
  });

export const createOfflineLicense = () =>
  mutationOptions({
    mutationFn: (payload: CreateOfflineLicenseInput) => createOfflineLicenseFn({ data: payload }),
    meta: {
      invalidates: ({ licenseId }: CreateOfflineLicenseInput) => [['licenses', licenseId, 'offline']],
    },
  });
