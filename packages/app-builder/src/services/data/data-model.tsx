import { type DataModel } from '@app-builder/models';
import { type DataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import { createSimpleContext } from '@app-builder/utils/create-context';

const DataModelContext = createSimpleContext<DataModel>('DataModelContext');
const DataModelPermissionsContext = createSimpleContext<DataModelPermissions>('DataModelPermissionsContext');

export function DataModelContextProvider({
  dataModel,
  permissions,
  children,
}: {
  dataModel: DataModel;
  permissions: DataModelPermissions;
  children: React.ReactNode;
}) {
  return (
    <DataModelContext.Provider value={dataModel}>
      <DataModelPermissionsContext.Provider value={permissions}>{children}</DataModelPermissionsContext.Provider>
    </DataModelContext.Provider>
  );
}

export const useDataModel = DataModelContext.useValue;
export const useDataModelPermissions = DataModelPermissionsContext.useValue;
