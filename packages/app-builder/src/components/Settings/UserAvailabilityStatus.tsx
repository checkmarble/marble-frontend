import { useUnavailabilitySettings } from '@app-builder/queries/settings/personal-settings';
import { SetMyselfAvailable } from './SetMyselfAvailable';
import { SetMyselfUnavailable } from './SetMyselfUnavailable';

export function UserAvailabilityStatus({ hasAutoAssignmentEntitlement }: { hasAutoAssignmentEntitlement: boolean }) {
  const { query: unavailabilityQuery } = useUnavailabilitySettings();

  if (!hasAutoAssignmentEntitlement) {
    return null;
  }

  if (unavailabilityQuery.isSuccess && unavailabilityQuery.data.until === null) {
    return <SetMyselfUnavailable />;
  }

  if (unavailabilityQuery.isSuccess && unavailabilityQuery.data.until !== null) {
    return <SetMyselfAvailable />;
  }

  return null;
}
