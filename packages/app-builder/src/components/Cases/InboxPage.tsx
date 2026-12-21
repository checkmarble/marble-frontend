import { Page } from '@app-builder/components';
import { CasesList } from '@app-builder/components/Cases/Inbox/CasesList';
import { FavoriteInboxButton } from '@app-builder/components/Cases/Inbox/FavoriteInboxButton';
import { InboxFilterBar } from '@app-builder/components/Cases/Inbox/FilterBar/FilterBar';
import { MY_INBOX_ID } from '@app-builder/constants/inboxes';
import { useBase64Query } from '@app-builder/hooks/useBase64Query';
import { useTanstackTableListSelection } from '@app-builder/hooks/useTanstackTableListSelection';
import { Case } from '@app-builder/models/cases';
import { InboxWithCasesCount } from '@app-builder/models/inbox';
import { PaginatedResponse } from '@app-builder/models/pagination';
import { filtersSchema, useGetCasesQuery } from '@app-builder/queries/cases/get-cases';
import { useMassUpdateCasesMutation } from '@app-builder/queries/cases/mass-update';
import { useOrganizationUsers } from '@app-builder/services/organization/organization-users';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { match } from 'ts-pattern';
import { Button, cn, Panel, SearchInput } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { Spinner } from '../Spinner';
import { CreateCase } from './CreateCase';
import { BatchActions, MassUpdateCasesFn } from './Inbox/BatchActions';
import { InboxEmptyState } from './Inbox/InboxEmptyState';
import { SelectCaseById } from './Inbox/SelectCaseById';
import { CasesNavigationTabs } from './Navigation/Tabs';

const ALLOWED_FILTERS = [
  'dateRange',
  'statuses',
  'qualification',
  'includeSnoozed',
  'excludeAssigned',
  'assignee',
  'tagId',
] as const;
const EXCLUDED_FILTERS = ['excludeAssigned', 'assignee'] as const;

type InboxPageProps = {
  inboxId: string;
  inboxes: InboxWithCasesCount[];
  inboxUsersIds: string[];
  inboxEditorRoles: string[];
  canViewNavigationTabs: boolean;
  canOpenScreeningReview: boolean;
  /** The SAR status column belongs to SAR generation, so only its organizations see it. */
  showSarStatus: boolean;
  query: string;
  limit: number;
  order: 'ASC' | 'DESC';
  updatePage: (newQuery: string, newLimit: number, newOrder: 'ASC' | 'DESC') => void;
  onInboxSelect: (inboxId: string) => void;
  favoriteInboxId?: string;
};

export const InboxPage = ({
  inboxId,
  inboxes,
  inboxUsersIds,
  inboxEditorRoles,
  canViewNavigationTabs,
  canOpenScreeningReview,
  showSarStatus,
  query,
  limit,
  order,
  updatePage,
  onInboxSelect,
  favoriteInboxId: initialFavoriteInboxId,
}: InboxPageProps) => {
  const { t } = useTranslation(['common', 'cases']);
  const [searchValue, setSearchValue] = useState('');
  const [favoriteInboxId, setFavoriteInboxId] = useState(initialFavoriteInboxId);
  const [isAddingCase, setIsAddingCase] = useState(false);
  const { orgUsers } = useOrganizationUsers();
  const navigate = useNavigate();

  const assignableUsers = useMemo(() => {
    return orgUsers.filter(
      ({ userId, roles }) =>
        inboxUsersIds.includes(userId) || roles.some(({ role }) => inboxEditorRoles.includes(role)),
    );
  }, [orgUsers, inboxUsersIds, inboxEditorRoles]);

  const allowedFilters = useMemo(() => {
    if (inboxId === MY_INBOX_ID) {
      return ALLOWED_FILTERS.filter((filter: string) => !(EXCLUDED_FILTERS as readonly string[]).includes(filter));
    }
    return ALLOWED_FILTERS;
  }, [inboxId]);

  const parsedQuery = useBase64Query(filtersSchema, query, {
    onUpdate(newQuery) {
      updatePage(newQuery, limit, order);
    },
  });
  const casesQuery = useGetCasesQuery(inboxId, parsedQuery.data, limit, order);
  const massUpdateCasesMutation = useMassUpdateCasesMutation();
  const queryClient = useQueryClient();

  const isSubsequentlyFetching = casesQuery.isFetchingNextPage || (casesQuery.isFetching && !casesQuery.isPending);
  const [currentPage, setCurrentPage] = useState(0);

  // region: To avoid flickering the results only reset the current page when data arrives (only on filters or inbox change)
  const lastFirstPageResultRef = useRef<PaginatedResponse<Case> | undefined>(undefined);
  const hasChangedFiltersOrInboxRef = useRef(false);

  useEffect(() => {
    hasChangedFiltersOrInboxRef.current = true;
  }, [inboxId, query]);

  useEffect(() => {
    if (lastFirstPageResultRef.current !== casesQuery.data?.pages[0]) {
      lastFirstPageResultRef.current = casesQuery.data?.pages[0];
      if (hasChangedFiltersOrInboxRef.current) {
        hasChangedFiltersOrInboxRef.current = false;
        setCurrentPage(0);
      }
    }
  }, [casesQuery.data?.pages[0]]);
  // endregion

  const casesForSelection = casesQuery.data?.pages[currentPage]?.items ?? [];
  const { hasSelectedRows, getSelectedRows, selectionProps, tableProps, setRowSelection } =
    useTanstackTableListSelection<Case>(casesForSelection, (row) => row.id);

  useEffect(() => {
    setRowSelection({});
  }, [currentPage, limit, order, query, inboxId, setRowSelection]);

  const onMassUpdateCases: MassUpdateCasesFn = (items, params) => {
    const caseIds = items.map((item) => item.id);
    massUpdateCasesMutation.mutateAsync({ caseIds, ...params }).then((res) => {
      queryClient.invalidateQueries();
    });
  };

  const handleNavigate = (caseId: string) => {
    navigate({
      to: '/cases/$caseId',
      params: { caseId: fromUUIDtoSUUID(caseId) },
      search: inboxId === MY_INBOX_ID ? {} : { fromInbox: fromUUIDtoSUUID(inboxId) },
    });
  };

  if (inboxes.length === 0 && inboxId === MY_INBOX_ID) {
    return (
      <Page.Main className="flex flex-col">
        <Page.Content>
          {canViewNavigationTabs || canOpenScreeningReview ? (
            <CasesNavigationTabs showAdminSections={canViewNavigationTabs} inboxId={inboxId} />
          ) : null}
          <InboxEmptyState canManageInboxes={canViewNavigationTabs} />
        </Page.Content>
      </Page.Main>
    );
  }

  return (
    <Page.Main className="flex flex-col">
      <div
        className={cn(
          'h-1 animate-gradient bg-linear-to-r from-transparent from-25% via-purple-primary to-transparent to-75% invisible',
          {
            visible: isSubsequentlyFetching,
          },
        )}
      />
      <Page.Content width="table">
        {canViewNavigationTabs || canOpenScreeningReview ? (
          <CasesNavigationTabs showAdminSections={canViewNavigationTabs} inboxId={inboxId} />
        ) : null}
        <div className="flex flex-col gap-md relative">
          <div className="flex justify-between">
            <div className="flex gap-sm items-center">
              {hasSelectedRows && casesQuery.isSuccess ? (
                <BatchActions
                  selectedCases={getSelectedRows()}
                  inboxes={inboxes}
                  assignableUsers={assignableUsers}
                  onMassUpdateCases={onMassUpdateCases}
                />
              ) : null}
              <InboxFilterBar
                inboxId={inboxId}
                inboxes={inboxes}
                allowedFilters={allowedFilters}
                filters={parsedQuery.asArray}
                updateFilters={parsedQuery.update}
                onInboxSelect={onInboxSelect}
              />
            </div>
            <div className="flex gap-sm items-center">
              <FavoriteInboxButton
                inboxId={inboxId}
                isFavorite={favoriteInboxId === (inboxId === MY_INBOX_ID ? inboxId : fromUUIDtoSUUID(inboxId))}
                onToggle={setFavoriteInboxId}
              />
              <SelectCaseById onNavigate={handleNavigate} />
              <SearchInput
                size="medium"
                className="w-60"
                placeholder={t('cases:search.placeholder')}
                value={searchValue}
                onChange={setSearchValue}
                onEnterKeyDown={(value) => {
                  parsedQuery.update({ name: value });
                  setSearchValue('');
                }}
              />
              <Button
                size="medium"
                variant="primary"
                appearance="stroked"
                mode="icon"
                data-test="create-case-trigger"
                onClick={() => {
                  setIsAddingCase(true);
                }}
              >
                <Icon icon="plus" className="size-4" />
              </Button>
              <Panel.Root open={isAddingCase} onOpenChange={setIsAddingCase}>
                <CreateCase inboxId={inboxId === MY_INBOX_ID ? null : inboxId} />
              </Panel.Root>
            </div>
          </div>

          {match(casesQuery)
            .with({ isPending: true }, () => {
              return (
                <div className=" border border-grey-border rounded-md">
                  <div className="h-13 border-b border-grey-border"></div>
                  <div className="h-30 bg-grey-background animate-pulse flex items-center justify-center">
                    <Spinner className="size-12" />
                  </div>
                </div>
              );
            })
            .with({ isError: true }, () => {
              return (
                <div className="border-red-disabled bg-red-background text-red-primary mt-md rounded-sm border p-lg flex flex-col gap-sm items-center">
                  <span>{t('cases:errors.fetching_cases')}</span>
                  <Button variant="secondary" onClick={() => casesQuery.refetch()}>
                    {t('common:retry')}
                  </Button>
                </div>
              );
            })
            .with({ isSuccess: true }, (successCasesQuery) => {
              return (
                <CasesList
                  key={inboxId}
                  casesQuery={successCasesQuery}
                  sorting={order}
                  limit={limit}
                  setLimit={(newLimit) => updatePage(query, newLimit, order)}
                  onSortingChange={(newOrder) => updatePage(query, limit, newOrder)}
                  currentPage={currentPage}
                  setCurrentPage={setCurrentPage}
                  fromInboxId={inboxId}
                  showSarStatus={showSarStatus}
                  selectable
                  selectionProps={selectionProps}
                  tableProps={tableProps}
                />
              );
            })
            .exhaustive()}
        </div>
      </Page.Content>
    </Page.Main>
  );
};
