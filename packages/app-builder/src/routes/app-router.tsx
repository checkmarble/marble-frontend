import { ErrorComponent } from '@app-builder/components';
import { authI18n } from '@app-builder/components/Auth/auth-i18n';
import { ForbiddenCard } from '@app-builder/components/ForbiddenPage';
import { isForbiddenError } from '@app-builder/models/http-errors';
import { getLandingPage } from '@app-builder/server/landing-page';
import { logoutFn } from '@app-builder/server-fns/auth';
import { segment } from '@app-builder/services/segment';
import { FORBIDDEN } from '@app-builder/utils/http/http-status-codes';
import * as Sentry from '@sentry/tanstackstart-react';
import { createFileRoute, isRedirect, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';
import { Button, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { authMiddleware } from '../middlewares/auth-middleware';

const appRouterLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function appRouterLoader({ context }) {
    const { user, api, entitlements } = context;
    throw redirect({ to: (await getLandingPage(api, user, entitlements)) ?? '/lost' });
  });

export const Route = createFileRoute('/app-router')({
  loader: () => appRouterLoader(),
  errorComponent: AppRouterError,
});

function AppRouterError({ error }: { error: unknown }) {
  const { t } = useTranslation(authI18n);

  let errorComponent;
  if (error instanceof Response && error.status === FORBIDDEN) {
    errorComponent = (
      <div className="m-auto flex flex-col items-center gap-md">
        <Typo variant="title1" className="text-purple-hover">
          {t('common:error_boundary.marble_admin.title')}
        </Typo>
        <p className="text-s mb-lg">{t('common:error_boundary.marble_admin.subtitle')}</p>
        <div className="mb-xs">
          <Button
            variant="primary"
            onClick={() => {
              void segment.reset();
              void logoutFn({ data: {} });
            }}
          >
            <Icon icon="logout" className="size-5" />
            {t('common:auth.logout')}
          </Button>
        </div>
      </div>
    );
  } else if (isForbiddenError(error)) {
    return (
      <div className="bg-purple-background-light flex min-h-screen items-center justify-center p-xl">
        <ForbiddenCard />
      </div>
    );
  } else if (!isRedirect(error)) {
    Sentry.captureException(error);
    errorComponent = <ErrorComponent error={error} />;
  }

  return (
    <div className="bg-purple-background-light flex min-h-screen items-center justify-center p-xl">
      <div className="bg-surface-card flex max-w-md rounded-2xl p-2xl shadow-md">{errorComponent}</div>
    </div>
  );
}
