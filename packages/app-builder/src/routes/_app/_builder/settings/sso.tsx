import { SsoSettingsPage } from '@app-builder/components/Settings/Sso/SsoSettingsPage';
import { getSsoSettingsFn } from '@app-builder/server-fns/settings';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/_builder/settings/sso')({
  loader: () => getSsoSettingsFn(),
  component: SsoSettings,
});

function SsoSettings() {
  const settings = Route.useLoaderData();

  return <SsoSettingsPage settings={settings} />;
}
