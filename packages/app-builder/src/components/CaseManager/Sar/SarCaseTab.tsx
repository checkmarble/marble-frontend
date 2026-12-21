import { CaseStatusBadgeV2 } from '@app-builder/components/Cases/CaseStatus';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { type CaseClient, type CaseDetail } from '@app-builder/models/cases';
import { type DataModel, getObjectName } from '@app-builder/models/data-model';
import { type SarObjectRef } from '@app-builder/models/sar';
import { useFormatDateTime } from '@app-builder/utils/format';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { ExpandableText } from './SarExpandableText';

function CaseSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-xs">
      <Typo variant="subtitle2">{title}</Typo>
      {children}
    </section>
  );
}

export function CaseTab({
  caseDetail,
  caseClients,
  dataModel,
}: {
  caseDetail?: CaseDetail;
  caseClients?: CaseClient[];
  dataModel: DataModel;
}) {
  const { t } = useTranslation(['sar', 'cases']);
  const formatDateTime = useFormatDateTime();
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);

  if (!caseDetail) {
    return <p className="text-xs text-grey-secondary">{t('sar:panel.case.unavailable')}</p>;
  }

  const clients = caseClients ?? [];
  const comments = caseDetail.events.filter((event) => event.eventType === 'comment_added');

  return (
    <div className="flex flex-col gap-md text-xs">
      <section className="flex flex-col gap-xs">
        <div className="flex items-start justify-between gap-sm">
          <Typo variant="subtitle1">{caseDetail.name}</Typo>
          <Link
            to="/cases/s/$caseId/principal"
            params={{ caseId: fromUUIDtoSUUID(caseDetail.id) }}
            className="text-xs text-purple-primary shrink-0 hover:underline"
          >
            {t('sar:panel.case.open_case')}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-xs">
          <CaseStatusBadgeV2 status={caseDetail.status} outcome={caseDetail.outcome} variant="semi-full" />
          <span className="text-xs text-grey-secondary">
            {formatDateTime(caseDetail.createdAt, { dateStyle: 'medium' })}
          </span>
        </div>
      </section>

      {clients.length > 0 ? (
        <CaseSection title={t('sar:panel.case.clients')}>
          <ul className="flex flex-col gap-sm">
            {clients.map((client) => {
              const name = getObjectName(dataModel, client.tableName, client.object.data, client.objectId ?? '');
              const entries = Object.entries(client.object.data)
                .filter(
                  ([, value]) => value !== null && value !== undefined && value !== '' && typeof value !== 'object',
                )
                .slice(0, 6);
              return (
                <Card as="li" key={client.key} className="flex flex-col gap-xs p-sm">
                  <div className="flex items-center justify-between gap-xs">
                    <span className="font-medium">{name}</span>
                    {client.objectId ? (
                      <Button
                        variant="secondary"
                        mode="icon"
                        size="small"
                        aria-label={t('sar:draft.reference.preview', { label: name })}
                        onClick={() => setPreviewed({ table: client.tableName, objectId: client.objectId ?? '' })}
                      >
                        <Icon icon="eye" className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-xs">
                    <Tag color="grey" size="xs">
                      {client.tableName}
                    </Tag>
                    {client.kind === 'pivot' ? (
                      <Tag color="purple" size="xs">
                        {t('sar:inputs.add.reason.pivot')}
                      </Tag>
                    ) : null}
                  </div>
                  {entries.length > 0 ? (
                    <dl className="grid grid-cols-[auto_1fr] gap-x-sm gap-y-2xs">
                      {entries.map(([field, value]) => (
                        <div key={field} className="contents">
                          <dt className="text-grey-secondary">{field}</dt>
                          <dd className="truncate">{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </Card>
              );
            })}
          </ul>
        </CaseSection>
      ) : null}

      <CaseSection title={t('sar:panel.case.alerts', { count: caseDetail.decisions.length })}>
        {caseDetail.decisions.length === 0 ? (
          <p className="text-grey-secondary">{t('cases:case_detail.alerts.no_alerts')}</p>
        ) : (
          <ul className="flex flex-col gap-xs">
            {caseDetail.decisions.map((decision) => (
              <Card as="li" key={decision.id} className="flex flex-col gap-2xs p-sm">
                <div className="flex items-center justify-between gap-xs">
                  <span className="font-medium">{decision.scenario.name}</span>
                  <Tag color="grey" size="xs">
                    {decision.outcome}
                  </Tag>
                </div>
                <span className="text-grey-secondary">
                  {formatDateTime(decision.createdAt, { dateStyle: 'short' })} · {decision.triggerObjectType}
                </span>
              </Card>
            ))}
          </ul>
        )}
      </CaseSection>

      {comments.length > 0 ? (
        <CaseSection title={t('sar:panel.case.notes')}>
          <ul className="flex flex-col gap-xs">
            {comments.map((event) => (
              <Card as="li" key={event.id} className="flex flex-col gap-2xs p-sm">
                {event.comment ? (
                  <ExpandableText text={event.comment} limit={180} className="whitespace-pre-wrap" />
                ) : null}
                <span className="text-2xs text-grey-secondary">
                  {formatDateTime(event.createdAt, { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </Card>
            ))}
          </ul>
        </CaseSection>
      ) : null}

      {caseDetail.files.length > 0 ? (
        <CaseSection title={t('sar:panel.case.files')}>
          <ul className="flex flex-col gap-xs">
            {caseDetail.files.map((file) => (
              <li key={file.id} className="flex items-center gap-xs">
                <Icon icon="attachment" className="size-3.5 text-grey-secondary shrink-0" />
                <span className="truncate">{file.fileName}</span>
              </li>
            ))}
          </ul>
        </CaseSection>
      ) : null}

      {previewed ? (
        <IngestedObjectDetailModal
          tableName={previewed.table}
          objectId={previewed.objectId}
          onClose={() => setPreviewed(null)}
        />
      ) : null}
    </div>
  );
}
