import { FormErrorOrDescription } from '@app-builder/components/Form/Tanstack/FormErrorOrDescription';
import { Nudge } from '@app-builder/components/Nudge';
import { SelectEvents } from '@app-builder/components/Webhooks/EventTypes';
import { type EventType } from '@app-builder/models/webhook';
import {
  UpdateWebhookPayload,
  updateWebhookPayloadSchema,
  useUpdateWebhookMutation,
} from '@app-builder/queries/settings/webhooks/update-webhook';
import { webhooksEventsDocHref } from '@app-builder/services/documentation-href';
import { getFieldErrors } from '@app-builder/utils/form';
import { useForm } from '@tanstack/react-form';
import { useRouter } from '@tanstack/react-router';
import { type FeatureAccessLevelDto } from 'marble-api/generated/feature-access-api';
import * as React from 'react';
import toast from 'react-hot-toast';
import { Trans, useTranslation } from 'react-i18next';
import { match } from 'ts-pattern';
import { Input, Modal } from 'ui-design-system';
import { ExternalLink } from 'ui-design-system/src/ExternalLink/ExternalLink';

export function UpdateWebhook({
  defaultValue,
  children,
  webhooksEntitlement,
}: {
  defaultValue: UpdateWebhookPayload;
  children: React.ReactElement;
  webhooksEntitlement: FeatureAccessLevelDto;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Modal.Root open={open} onOpenChange={setOpen}>
      <Modal.Trigger asChild>{children}</Modal.Trigger>
      <Modal.Content>
        <UpdateWebhookContent defaultValue={defaultValue} webhooksEntitlement={webhooksEntitlement} setOpen={setOpen} />
      </Modal.Content>
    </Modal.Root>
  );
}

function UpdateWebhookContent({
  defaultValue,
  setOpen,
  webhooksEntitlement,
}: {
  defaultValue: UpdateWebhookPayload;
  setOpen: (open: boolean) => void;
  webhooksEntitlement: FeatureAccessLevelDto;
}) {
  const { t } = useTranslation(['common', 'settings']);
  const updateWebhookMutation = useUpdateWebhookMutation();
  const router = useRouter();

  const form = useForm({
    defaultValues: defaultValue,
    onSubmit: async ({ value }) => {
      try {
        await updateWebhookMutation.mutateAsync(value);
        setOpen(false);
        router.invalidate();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t('common:errors.unknown'));
      }
    },
    validators: {
      onSubmitAsync: updateWebhookPayloadSchema,
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        form.handleSubmit();
      }}
    >
      <Modal.Title>{t('settings:webhooks.update_webhook')}</Modal.Title>
      <div className="flex flex-col gap-lg p-lg">
        <form.Field
          name="eventTypes"
          validators={{
            onChange: updateWebhookPayloadSchema.shape.eventTypes,
          }}
        >
          {(field) => (
            <div className="flex flex-col items-start gap-sm">
              <label htmlFor={field.name} className="flex items-center gap-sm">
                {t('settings:webhooks.event_types')}
                {match(webhooksEntitlement)
                  .with('allowed', () => null)
                  .otherwise((status) => (
                    <Nudge kind={status} content={t('settings:webhooks.nudge')} className="size-6" />
                  ))}
              </label>
              <SelectEvents
                selectedEventTypes={field.state.value}
                className="w-full"
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(types) => field.handleChange(types as EventType[])}
                webhooksEntitlement={webhooksEntitlement}
              />
              <FormErrorOrDescription
                errors={getFieldErrors(field.state.meta.errors)}
                description={
                  <span className="whitespace-pre-wrap">
                    <Trans
                      t={t}
                      i18nKey="settings:webhooks.events_documentation"
                      components={{
                        DocLink: <ExternalLink href={webhooksEventsDocHref} />,
                      }}
                    />
                  </span>
                }
              />
            </div>
          )}
        </form.Field>

        <form.Field
          name="httpTimeout"
          validators={{
            onChange: updateWebhookPayloadSchema.shape.httpTimeout,
          }}
        >
          {(field) => (
            <div className="flex flex-col items-start gap-sm">
              <label htmlFor={field.name}>{t('settings:webhooks.http_timeout')}</label>
              <Input
                id={field.name}
                type="number"
                name={field.name}
                defaultValue={field.state.value}
                onChange={(e) => field.handleChange(Number(e.currentTarget.value))}
                onBlur={field.handleBlur}
                aria-invalid={field.state.meta.errors.length > 0 || undefined}
                borderColor={field.state.meta.errors.length === 0 ? 'greyfigma-90' : 'redfigma-47'}
                className="w-full"
              />
              <FormErrorOrDescription
                errors={getFieldErrors(field.state.meta.errors)}
                description={t('settings:webhooks.http_timeout.description')}
              />
            </div>
          )}
        </form.Field>
      </div>
      <Modal.Footer>
        <Modal.FooterButton isCloseButton label={t('common:cancel')} />
        <Modal.FooterButton
          label={t('settings:webhooks.update_webhook')}
          type="submit"
          name="update"
          isLoading={updateWebhookMutation.isPending}
          leadingIcon="edit-square"
        />
      </Modal.Footer>
    </form>
  );
}
