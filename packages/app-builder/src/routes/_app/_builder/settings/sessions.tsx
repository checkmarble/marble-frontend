import { Callout, Page } from '@app-builder/components';
import { FormErrorOrDescription } from '@app-builder/components/Form/Tanstack/FormErrorOrDescription';
import { SettingCard } from '@app-builder/components/Settings/settingCard';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { SESSION_LIMITS } from '@app-builder/schemas/settings';
import { updateOrganizationSessionsFn } from '@app-builder/server-fns/settings';
import { getInstanceSessionLimits } from '@app-builder/services/auth/auth-session.server';
import { useOrganizationDetails } from '@app-builder/services/organization/organization-detail';
import { canUpdateOrganization } from '@app-builder/services/permissions';
import { getFieldErrors, handleSubmit } from '@app-builder/utils/form';
import { useForm } from '@tanstack/react-form';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { createServerFn, useServerFn } from '@tanstack/react-start';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, NumberInput } from 'ui-design-system';
import { z } from 'zod/v4';

const sessionsLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function sessionsLoader({ context }) {
    if (!canUpdateOrganization(context.user)) {
      throw redirect({ to: '/app-router' });
    }

    return { instanceLimits: getInstanceSessionLimits() };
  });

export const Route = createFileRoute('/_app/_builder/settings/sessions')({
  loader: () => sessionsLoader(),
  component: Sessions,
});

const HOUR = 3600;
const MINUTE = 60;
const toUnit = (seconds: number | null, unit: number) => (seconds === null ? null : seconds / unit);
const toSeconds = (value: number | null, unit: number) => (value === null ? null : Math.round(value * unit));

function Sessions() {
  const { t } = useTranslation(['settings', 'common']);
  const { org: organization } = useOrganizationDetails();
  const { instanceLimits } = Route.useLoaderData();
  const updateOrganizationSessions = useServerFn(updateOrganizationSessionsFn);
  const router = useRouter();

  // A value above the instance limit would have no effect: the instance limit always applies.
  const range = (minSeconds: number, instanceSeconds: number, unit: number) => {
    const min = minSeconds / unit;
    // An instance limit below the backend minimum still leaves the minimum selectable.
    const max = Math.max(minSeconds, Math.min(instanceSeconds, SESSION_LIMITS.max)) / unit;
    const message = t('settings:sessions.out_of_range', { min, max });
    return z.number().min(min, message).max(max, message).nullable();
  };
  const formSchema = z.object({
    maxAgeHours: range(SESSION_LIMITS.maxAgeMin, instanceLimits.maxAge, HOUR),
    idleTimeoutMinutes: range(SESSION_LIMITS.idleTimeoutMin, instanceLimits.idleTimeout, MINUTE),
  });

  const updateMutation = useMutation({
    mutationFn: updateOrganizationSessions,
  });

  const defaultValues: z.infer<typeof formSchema> = {
    maxAgeHours: toUnit(organization.sessionMaxAgeSeconds, HOUR),
    idleTimeoutMinutes: toUnit(organization.sessionIdleTimeoutSeconds, MINUTE),
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: formSchema },
    onSubmit: async ({ value }) => {
      try {
        await updateMutation.mutateAsync({
          data: {
            sessionMaxAgeSeconds: toSeconds(value.maxAgeHours, HOUR),
            sessionIdleTimeoutSeconds: toSeconds(value.idleTimeoutMinutes, MINUTE),
          },
        });
        toast.success(t('common:success.save'));
        router.invalidate();
      } catch {
        toast.error(t('common:errors.unknown'));
      }
    },
  });

  const fields = [
    {
      name: 'maxAgeHours',
      label: t('settings:sessions.max_age.label'),
      description: t('settings:sessions.max_age.description'),
      placeholder: instanceLimits.maxAge / HOUR,
      // 4 decimals of an hour show a value saved in seconds to within a second.
      decimalPrecision: 4,
    },
    {
      name: 'idleTimeoutMinutes',
      label: t('settings:sessions.idle_timeout.label'),
      description: t('settings:sessions.idle_timeout.description'),
      placeholder: instanceLimits.idleTimeout / MINUTE,
      decimalPrecision: 2,
    },
  ] as const;

  return (
    <Page.Content width="readable">
      <form className="flex flex-col gap-md" onSubmit={handleSubmit(form)}>
        <div className="flex items-center justify-between gap-md">
          <Callout variant="outlined" iconColor="purple">
            {t('settings:sessions.instance_default')}
          </Callout>
          <Button type="submit" variant="primary" appearance="stroked" className="shrink-0">
            {t('settings:save-settings')}
          </Button>
        </div>
        <SettingCard title={t('settings:sessions')}>
          <Card className="p-md">
            <div className="flex flex-col gap-lg w-full lg:w-1/2">
              {fields.map(({ name, label, description, placeholder, decimalPrecision }) => (
                <form.Field key={name} name={name}>
                  {(field) => (
                    <div className="flex flex-col gap-sm">
                      <label htmlFor={field.name}>{label}</label>
                      <NumberInput
                        id={field.name}
                        nullable
                        decimalPrecision={decimalPrecision}
                        value={field.state.value}
                        placeholder={String(placeholder)}
                        onChange={field.handleChange}
                        onBlur={field.handleBlur}
                        aria-invalid={field.state.meta.errors.length > 0 || undefined}
                        borderColor={field.state.meta.errors.length === 0 ? 'greyfigma-90' : 'redfigma-47'}
                      />
                      <FormErrorOrDescription
                        errors={getFieldErrors(field.state.meta.errors)}
                        description={description}
                      />
                    </div>
                  )}
                </form.Field>
              ))}
            </div>
          </Card>
        </SettingCard>
      </form>
    </Page.Content>
  );
}
