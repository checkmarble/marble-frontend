import { Page } from '@app-builder/components';
import { SarFormatParametersSection } from '@app-builder/components/Settings/Sar/SarFormatParametersSection';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { sarFormatLabel } from '@app-builder/models/sar';
import { getOrganizationFeatureFlags } from '@app-builder/server/feature-flags';
import { listSarFormats } from '@app-builder/server/sar';
import { canUpdateOrganization } from '@app-builder/services/permissions';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const sarSettingsLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function sarSettingsLoader({ context }) {
    const featureFlags = await getOrganizationFeatureFlags(context.api);
    if (!featureFlags.SAR_GENERATION || !canUpdateOrganization(context.user)) throw redirect({ to: '/app-router' });

    const formats = (await listSarFormats(context.api)).filter((f) => f.status !== 'retired');
    // Format parameters are per family: render them with the schema of its active format.
    const byFamily = new Map<string, (typeof formats)[number]>();
    for (const format of formats) {
      const known = byFamily.get(format.family);
      if (!known || (known.status !== 'active' && format.status === 'active')) byFamily.set(format.family, format);
    }
    return {
      families: [...byFamily.values()].map((f) => ({ family: f.family, formatKey: f.key, label: sarFormatLabel(f) })),
    };
  });

export const Route = createFileRoute('/_app/_builder/settings/sar')({
  loader: () => sarSettingsLoader(),
  component: SarSettings,
});

function SarSettings() {
  const { families } = Route.useLoaderData();

  return (
    <Page.Content width="readable">
      {families.map(({ family, formatKey, label }) => (
        <SarFormatParametersSection key={family} family={family} formatKey={formatKey} formatLabel={label} />
      ))}
    </Page.Content>
  );
}
