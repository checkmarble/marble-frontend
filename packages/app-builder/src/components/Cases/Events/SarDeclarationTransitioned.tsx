import { casesI18n } from '@app-builder/components';
import { EventTime } from '@app-builder/components/Cases/Events/Time';
import { type SarDeclarationEvent } from '@app-builder/models/cases';
import { useOrganizationUsers } from '@app-builder/services/organization/organization-users';
import { getFullName } from '@app-builder/services/user';
import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Icon } from 'ui-icons';

export const SarDeclarationTransitionedDetail = ({ event }: { event: SarDeclarationEvent }) => {
  const { getOrgUserById } = useOrganizationUsers();
  const { t } = useTranslation(casesI18n);
  const user = useMemo(() => (event.userId ? getOrgUserById(event.userId) : undefined), [event.userId, getOrgUserById]);

  return (
    <div key={event.id} className="flex w-full flex-col gap-xs">
      <div className="flex w-full items-center gap-sm">
        <div className="bg-surface-card border-grey-border flex size-6 shrink-0 grow-0 items-center justify-center rounded-full border">
          <Icon icon="full-flag" className="text-grey-primary size-3" />
        </div>
        <span className="text-grey-primary inline-flex h-full items-center whitespace-pre text-xs">
          <Trans
            t={t}
            i18nKey={`case_detail.history.event_detail.${event.eventType}`}
            components={{ Actor: <span className="font-bold capitalize" /> }}
            values={{
              actor: user
                ? getFullName(user)
                : t('cases:case_detail.history.event_detail.sar_declaration_unknown_actor'),
            }}
          />
        </span>
        <EventTime time={event.createdAt} />
      </div>
      {event.detail && event.eventType !== 'sar_declaration_created' ? (
        <p dir="auto" className="text-grey-secondary ms-8 whitespace-pre-wrap break-words text-xs">
          {event.eventType === 'sar_declaration_filed'
            ? t('cases:case_detail.history.event_detail.sar_declaration_receipt', { receipt: event.detail })
            : event.detail}
        </p>
      ) : null}
    </div>
  );
};
