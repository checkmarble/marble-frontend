import { ScoringSectionLayout } from '@app-builder/components/UserScoring/ScoringSectionLayout';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getSettings } from '@app-builder/server/user-scoring';
import { hasUserScoringEntitlement } from '@app-builder/services/entitlements';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const userScoringLayoutLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function userScoringLayout({ context }) {
    const { api, user, entitlements } = context;

    if (!hasUserScoringEntitlement(entitlements)) {
      throw redirect({ to: '/app-router' });
    }

    const settings = await getSettings(api);

    return {
      settings,
      canUpdateScoringSettings: user.permissions.canUpdateScoringSettings,
      canUpdateScoringRulesets: user.permissions.canUpdateScoringRulesets,
    };
  });

export const Route = createFileRoute('/_app/_builder/user-scoring')({
  loader: () => userScoringLayoutLoader(),
  component: UserScoringSectionLayout,
});

function UserScoringSectionLayout() {
  const { settings, canUpdateScoringRulesets } = Route.useLoaderData();
  return (
    <ScoringSectionLayout maxRiskLevel={settings?.maxRiskLevel} canUpdateScoringRulesets={canUpdateScoringRulesets} />
  );
}
