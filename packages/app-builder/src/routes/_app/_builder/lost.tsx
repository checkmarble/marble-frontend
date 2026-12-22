import { Page } from '@app-builder/components';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getLandingPage } from '@app-builder/server/landing-page';
import * as Sentry from '@sentry/tanstackstart-react';
import { createFileRoute, isRedirect, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';
import { Icon } from 'ui-icons';

// Sends the user back to a section once one opens to them (e.g. after an admin grants access).
const lostLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function lostLoader({ context }) {
    const { user, api, entitlements } = context;
    let landingPage: Awaited<ReturnType<typeof getLandingPage>> = null;
    try {
      landingPage = await getLandingPage(api, user, entitlements);
    } catch (error) {
      if (isRedirect(error)) throw error;
      // The page stays the fallback: a failed lookup shows it rather than an error.
      Sentry.captureException(error);
    }
    if (landingPage) throw redirect({ to: landingPage });
  });

export const Route = createFileRoute('/_app/_builder/lost')({
  staticData: { availableWithoutAccess: true },
  loader: () => lostLoader(),
  component: Lost,
});

function Lost() {
  const { t } = useTranslation(['common']);

  return (
    <Page.Main>
      <Page.Content className="items-center justify-center">
        <div className="border-grey-border bg-surface-card flex max-w-md flex-col items-center gap-md rounded-lg border p-xl">
          <div className="bg-purple-background-light flex size-12 items-center justify-center rounded-full">
            <Icon icon="lock" className="text-purple-primary size-6" />
          </div>
          <p className="text-grey-primary text-center text-m font-semibold">{t('common:lost.title')}</p>
          <p className="text-grey-secondary text-center text-s">{t('common:lost.subtitle')}</p>
        </div>
      </Page.Content>
    </Page.Main>
  );
}
