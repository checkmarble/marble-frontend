import { Page } from '@app-builder/components/Page';
import { useCanGoBack, useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from 'ui-design-system';
import { Icon } from 'ui-icons';

export function ForbiddenCard() {
  const { t } = useTranslation(['common']);
  const router = useRouter();
  const canGoBack = useCanGoBack();

  return (
    <div className="bg-surface-card flex w-full max-w-md flex-col items-center gap-md rounded-2xl p-2xl shadow-md">
      <div className="bg-purple-background-light flex size-12 items-center justify-center rounded-full">
        <Icon icon="lock" className="text-purple-primary size-6" />
      </div>
      <div className="flex flex-col items-center gap-xs">
        <p className="text-grey-primary text-center text-m font-semibold">{t('common:errors.forbidden.title')}</p>
        <p className="text-grey-secondary text-center text-s">{t('common:errors.forbidden.subtitle')}</p>
      </div>
      {canGoBack ? (
        <Button variant="secondary" onClick={() => router.history.back()}>
          <Icon icon="arrow-left" className="size-4" />
          {t('common:go_back')}
        </Button>
      ) : null}
    </div>
  );
}

export function ForbiddenPage() {
  return (
    <Page.Main className="items-center justify-center p-xl">
      <ForbiddenCard />
    </Page.Main>
  );
}
