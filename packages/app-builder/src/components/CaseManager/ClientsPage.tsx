import { ClientDocumentsPopover } from '@app-builder/components/Annotations/ClientDocumentsPopover';
import { ClientObjectTagList } from '@app-builder/components/Annotations/ClientObjectTagList';
import { DocumentsList } from '@app-builder/components/ClientDetail/DocumentsList';
import { CustomerKpis } from '@app-builder/components/CustomerKpis/CustomerKpis';
import { DataFields } from '@app-builder/components/Data/DataVisualisation/DataFields';
import { DataExplorerPanel } from '@app-builder/components/DataModelExplorer/DataExplorerPanel';
import { useBuilderLayoutData } from '@app-builder/hooks/routes-layout-data';
import { DataModel } from '@app-builder/models';
import { CaseClient, CaseDetail } from '@app-builder/models/cases';
import { useGetAnnotationsQuery } from '@app-builder/queries/data/get-annotations';
import { hasGraphExplorationEntitlement } from '@app-builder/services/entitlements';
import { useOrganizationDetails } from '@app-builder/services/organization/organization-detail';
import { clientDetailLinkParams } from '@app-builder/utils/routes/client-detail-url';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { Client360Table } from 'marble-api';
import { type FeatureAccessLevelDto } from 'marble-api/generated/feature-access-api';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, CtaV2ClassName, cn, Popover, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { DataModelExplorerProvider } from '../DataModelExplorer/Provider';
import { GraphAccessPlaceholder } from '../Graph/GraphAccessPlaceholder';
import { pageLayoutGutter } from '../Page/page-layout';
import { ClientCommentsListCard } from './ClientComments';
import { ClientRelatedAlertCasesCard } from './ClientRelatedAlertCasesCard';
import { isGraphEligibleClient } from './graph-pivots';
import { CommentContext } from './hooks/comment-context';
import { MainLinksGraph, mainLinksGraphMinHeight } from './MainLinksGraph';
import { NavigationOptions } from './NavigationOptions';
import { getObjectName } from './PivotTabs';
import { UserScoreBadge } from './UserScore/UserScoreBadge';

/** Fills the viewport so the embedded graph gets its height without the page scrolling. */
const clientColumnMinHeight = 'min-h-[calc(100dvh-12rem)]';

type CaseManagerClientsPageProps = {
  caseDetail: CaseDetail;
  dataModel: DataModel;
  client: CaseClient;
  client360Tables: Client360Table[];
  userScoringEntitlement: FeatureAccessLevelDto;
};

export function CaseManagerClientsPage({
  caseDetail,
  dataModel,
  client,
  client360Tables,
  userScoringEntitlement,
}: CaseManagerClientsPageProps) {
  const { t } = useTranslation(['common', 'cases', 'client360']);
  const queryClient = useQueryClient();
  const { currentUser } = useOrganizationDetails();
  const showGraph = hasGraphExplorationEntitlement(useBuilderLayoutData().entitlements);
  const { set } = CommentContext.useValue();
  const annotationsQuery = useGetAnnotationsQuery(client.tableName, client.objectId!, true);
  const [isEditingDocuments, setIsEditingDocuments] = useState(false);

  const ingestedInfo =
    client.isIngested && client.objectId ? { objectId: client.objectId, objectType: client.tableName } : null;
  const currentTable = dataModel.find((t) => t.name === client.tableName);
  const client360Table = client360Tables.find((table) => table.name === client.tableName);
  const entityName = client360Table?.alias || client360Table?.name || client.tableName;
  const clientName = getObjectName(dataModel, client.tableName, client.object.data, client.objectId ?? '');
  const showMainLinks = isGraphEligibleClient(client, dataModel);

  return (
    <DataModelExplorerProvider>
      <div className={cn('grid grid-cols-1 lg:grid-cols-2', pageLayoutGutter.gap)}>
        <div className={cn('flex flex-col gap-sm', showMainLinks && ingestedInfo && clientColumnMinHeight)}>
          <div className="flex justify-between items-center">
            <span className="font-medium">{clientName}</span>
            <div className="flex items-center gap-sm">
              {ingestedInfo ? (
                <UserScoreBadge userScoringEntitlement={userScoringEntitlement} {...ingestedInfo} />
              ) : null}
              {client360Table && ingestedInfo ? (
                <Link
                  to="/client-detail/$objectType/$objectId"
                  params={clientDetailLinkParams(ingestedInfo.objectType, ingestedInfo.objectId)}
                  className={CtaV2ClassName({ appearance: 'link', variant: 'primary' })}
                >
                  <Icon icon="eye" className="size-4" />
                  {t('common:see_all')}
                </Link>
              ) : null}
            </div>
          </div>
          <div className="flex gap-xs items-center">
            <Tag color="grey" className="capitalize">
              {entityName}
            </Tag>
            {client.objectId ? (
              <ClientObjectTagList
                caseId={caseDetail.id}
                tableName={client.tableName}
                objectId={client.objectId}
                annotations={annotationsQuery.data?.annotations.tags}
                placeholder={t('cases:manager.principal.add_tag_placeholder')}
              />
            ) : null}
          </div>
          <Card className="flex flex-col gap-sm text-small">
            <div>
              <DataFields object={client.object} table={client.tableName} options={{ layout: '2-columns' }} />
              {currentTable ? (
                <NavigationOptions
                  currentUser={currentUser}
                  client={client}
                  table={currentTable}
                  dataModel={dataModel}
                />
              ) : null}
            </div>
          </Card>
          {ingestedInfo ? <CustomerKpis currentUser={currentUser} {...ingestedInfo} /> : null}
          {showMainLinks && ingestedInfo ? (
            <div className={cn('flex flex-1 flex-col gap-sm', mainLinksGraphMinHeight)}>
              <div className="flex shrink-0 justify-between items-center">
                <Typo variant="title2">{t('cases:manager.clients.main_links_title')}</Typo>
                {showGraph ? (
                  <Link
                    from="/cases/s/$caseId/clients/$pivotValue"
                    to="/cases/s/$caseId/links/$pivotValue"
                    params={{ pivotValue: client.key }}
                    className={CtaV2ClassName({ appearance: 'link', variant: 'primary' })}
                  >
                    <Icon icon="eye" className="size-4" />
                    {t('common:see_all')}
                  </Link>
                ) : null}
              </div>
              {showGraph ? (
                <MainLinksGraph
                  objectType={ingestedInfo.objectType}
                  objectId={ingestedInfo.objectId}
                  dataModel={dataModel}
                />
              ) : (
                <GraphAccessPlaceholder />
              )}
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-lg">
          {ingestedInfo ? (
            <div className="flex flex-col gap-sm">
              <div className="flex justify-between items-center">
                <span className="font-medium">{t('cases:manager.clients.last_comments_title')}</span>
                <Button variant="secondary" onClick={() => set(ingestedInfo)}>
                  <Icon icon="plus" className="size-4" />
                  {t('common:add')}
                </Button>
              </div>
              <ClientCommentsListCard annotationsQuery={annotationsQuery} />
            </div>
          ) : null}

          <div className="flex flex-col gap-sm">
            <div className="font-medium">{t('cases:case_detail.pivot_panel.case_history')}</div>
            <ClientRelatedAlertCasesCard client={client} caseId={caseDetail.id} />
          </div>

          {ingestedInfo ? (
            <div className="flex flex-col gap-sm">
              <div className="flex justify-between items-center">
                <div className="font-medium">{t('client360:client_detail.documents.title')}</div>
                <div>
                  <Popover.Root open={isEditingDocuments} onOpenChange={setIsEditingDocuments}>
                    <Popover.Trigger asChild>
                      <Button variant="secondary">
                        <Icon icon="plus" className="size-4" />
                        <span>{t('common:add')}</span>
                      </Button>
                    </Popover.Trigger>
                    <Popover.Content
                      side="bottom"
                      align="end"
                      sideOffset={4}
                      collisionPadding={10}
                      className="w-[340px]"
                    >
                      <ClientDocumentsPopover
                        tableName={ingestedInfo.objectType}
                        objectId={ingestedInfo.objectId}
                        onAnnotateSuccess={() => {
                          setIsEditingDocuments(false);
                          queryClient.invalidateQueries({
                            queryKey: ['annotations', ingestedInfo.objectType, ingestedInfo.objectId],
                          });
                        }}
                      />
                    </Popover.Content>
                  </Popover.Root>
                </div>
              </div>
              <Card className="@container">
                <DocumentsList objectType={ingestedInfo.objectType} objectId={ingestedInfo.objectId} />
              </Card>
            </div>
          ) : null}
        </div>
      </div>
      <DataExplorerPanel caseId={caseDetail.id} dataModel={dataModel} />
    </DataModelExplorerProvider>
  );
}
