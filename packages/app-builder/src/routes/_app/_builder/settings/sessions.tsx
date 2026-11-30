import { Callout, Page } from '@app-builder/components';
import { FormErrorOrDescription } from '@app-builder/components/Form/Tanstack/FormErrorOrDescription';
import { SettingCard } from '@app-builder/components/Settings/settingCard';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getCurrentOrganization } from '@app-builder/server/organization';
import { updateOrganizationSessionsFn } from '@app-builder/server-fns/settings';
import { getInstanceSessionLimits } from '@app-builder/services/auth/auth-session.server';
import { canUpdateOrganization } from '@app-builder/services/permissions';
import { getFieldErrors, handleSubmit } from '@app-builder/utils/form';
import { useForm } from '@tanstack/react-form';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { createServerFn, useServerFn } from '@tanstack/react-start';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input } from 'ui-design-system';
import { z } from 'zod/v4';

const sessionsLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function sessionsLoader({ context }) {
    const { api, user } = context;

    if (!canUpdateOrganization(user)) {
      throw redirect({ to: '/app-router' });
    }

    return {
      organization: await getCurrentOrganization(api, user.organizationId),
      instanceLimits: getInstanceSessionLimits(),
    };
  });

export const Route = createFileRoute('/_app/_builder/settings/sessions')({
  loader: () => sessionsLoader(),
  component: Sessions,
});

// The backend accepts at most 30 days.
const MAX_SECONDS = 2_592_000;

function Sessions() {
  const { t } = useTranslation(['settings', 'common']);
  const { organization, instanceLimits } = Route.useLoaderData();
  const updateOrganizationSessions = useServerFn(updateOrganizationSessionsFn);
  const router = useRouter();

  const maxAgeCeilingHours = Math.min(instanceLimits.maxAge, MAX_SECONDS) / 3600;
  const idleCeilingMinutes = Math.min(instanceLimits.idleTimeout, MAX_SECONDS) / 60;
  const outOfRange = (min: number, max: number) => t('settings:sessions.out_of_range', { min, max });
  // A value above the instance limit would have no effect: the instance limit always applies.
  const formSchema = z.object({
    maxAgeHours: z
      .number()
      .min(1, outOfRange(1, maxAgeCeilingHours))
      .max(maxAgeCeilingHours, outOfRange(1, maxAgeCeilingHours))
      .nullable(),
    idleTimeoutMinutes: z
      .number()
      .min(5, outOfRange(5, idleCeilingMinutes))
      .max(idleCeilingMinutes, outOfRange(5, idleCeilingMinutes))
      .nullable(),
  });

  const updateMutation = useMutation({
    mutationFn: updateOrganizationSessions,
  });

  const defaultValues: z.infer<typeof formSchema> = {
    maxAgeHours: organization.sessionMaxAgeSeconds === null ? null : organization.sessionMaxAgeSeconds / 3600,
    idleTimeoutMinutes:
      organization.sessionIdleTimeoutSeconds === null ? null : organization.sessionIdleTimeoutSeconds / 60,
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: formSchema },
    onSubmit: async ({ value }) => {
      try {
        await updateMutation.mutateAsync({
          data: {
            sessionMaxAgeSeconds: value.maxAgeHours === null ? null : Math.round(value.maxAgeHours * 3600),
            sessionIdleTimeoutSeconds:
              value.idleTimeoutMinutes === null ? null : Math.round(value.idleTimeoutMinutes * 60),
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
      placeholder: instanceLimits.maxAge / 3600,
    },
    {
      name: 'idleTimeoutMinutes',
      label: t('settings:sessions.idle_timeout.label'),
      description: t('settings:sessions.idle_timeout.description'),
      placeholder: instanceLimits.idleTimeout / 60,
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
              {fields.map(({ name, label, description, placeholder }) => (
                <form.Field key={name} name={name}>
                  {(field) => (
                    <div className="flex flex-col gap-sm">
                      <label htmlFor={field.name}>{label}</label>
                      <Input
                        id={field.name}
                        type="number"
                        step="any"
                        value={field.state.value ?? ''}
                        placeholder={String(placeholder)}
                        onChange={(e) =>
                          field.handleChange(e.currentTarget.value === '' ? null : Number(e.currentTarget.value))
                        }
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
