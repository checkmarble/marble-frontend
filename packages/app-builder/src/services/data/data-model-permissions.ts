import { type CurrentUser } from '@app-builder/models';
import {
  canApplyArchetype,
  canCreateDataModelField,
  canCreateDataModelLink,
  canCreateDataModelPivot,
  canCreateDataModelTable,
  canDeleteDataModelField,
  canDeleteDataModelLink,
  canDeleteDataModelPivot,
  canDeleteDataModelTable,
  canEditDataModelField,
  canEditDataModelInfo,
  canExportOrg,
  canImportOrg,
  canIngestData,
} from '@app-builder/services/permissions';

export function getDataModelPermissions(user: CurrentUser) {
  return {
    canCreateDataModelTable: canCreateDataModelTable(user),
    canEditDataModelInfo: canEditDataModelInfo(user),
    canCreateDataModelField: canCreateDataModelField(user),
    canEditDataModelField: canEditDataModelField(user),
    canCreateDataModelLink: canCreateDataModelLink(user),
    canCreateDataModelPivot: canCreateDataModelPivot(user),
    canIngestData: canIngestData(user),
    canExportOrg: canExportOrg(user),
    canImportOrg: canImportOrg(user),
    canApplyArchetype: canApplyArchetype(user),
    canDeleteDataModelTable: canDeleteDataModelTable(user),
    canDeleteDataModelField: canDeleteDataModelField(user),
    canDeleteDataModelLink: canDeleteDataModelLink(user),
    canDeleteDataModelPivot: canDeleteDataModelPivot(user),
  };
}

export type DataModelPermissions = ReturnType<typeof getDataModelPermissions>;
