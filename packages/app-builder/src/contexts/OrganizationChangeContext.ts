import { type UserOrganization } from '@app-builder/models/organization';
import { createSimpleContext } from '@marble/shared';

interface OrganizationChangeContextValue {
  currentOrganizationId: string;
  organizations: UserOrganization[];
  changeOrganizationId: (organizationId: string) => void;
  isSwitching: boolean;
}

export const OrganizationChangeContext = createSimpleContext<OrganizationChangeContextValue>('OrganizationChange');

export function useOrganizationChange() {
  return OrganizationChangeContext.useValue();
}

export function useOrganizationChangeIfProvided() {
  return OrganizationChangeContext.useValueIfProvided();
}
