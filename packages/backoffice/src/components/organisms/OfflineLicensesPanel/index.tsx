import { makeQueryErrorComponent } from '@bo/components/common/ErrorComponent';
import {
  ENTITLEMENT_TOTAL,
  EntitlementsField,
  enabledCount,
  Field,
  formatDate,
  formatExpiryDate,
  SecretValue,
  toDateInputValue,
  useCopyToClipboard,
} from '@bo/components/common/license';
import { SuspenseQuery } from '@bo/components/core/SuspenseQuery';
import { createOfflineLicense, listOfflineLicensesQueryOptions } from '@bo/data/licenses';
import { useForm } from '@tanstack/react-form';
import { useMutation } from '@tanstack/react-query';
import type { LicenseDto, OfflineLicenseDto } from 'marble-api/generated/backoffice-api';
import { useState } from 'react';
import { Button, cn, Input, Panel, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

type View = { step: 'list' } | { step: 'form' } | { step: 'created'; offlineLicense: OfflineLicenseDto };

const FORM_ID = 'offline-license-form';
const DAY_MS = 24 * 60 * 60 * 1000;

const OfflineLicensesError = makeQueryErrorComponent(
  <span className="text-grey-secondary text-s">Could not load offline licences.</span>,
);

export function OfflineLicensesPanel({
  license,
  onOpenChange,
}: {
  license: LicenseDto | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Panel.Root open={license !== null} onOpenChange={onOpenChange}>
      <Panel.Container size="medium">
        <Panel.Content>
          {license ? (
            <OfflineLicensesPanelBody key={license.id} license={license} onClose={() => onOpenChange(false)} />
          ) : null}
        </Panel.Content>
      </Panel.Container>
    </Panel.Root>
  );
}

function OfflineLicensesPanelBody({ license, onClose }: { license: LicenseDto; onClose: () => void }) {
  const [view, setView] = useState<View>({ step: 'list' });

  switch (view.step) {
    case 'list':
      return <OfflineLicensesList license={license} onCreate={() => setView({ step: 'form' })} />;
    case 'form':
      return (
        <OfflineLicenseForm
          license={license}
          onBack={() => setView({ step: 'list' })}
          onCreated={(offlineLicense) => setView({ step: 'created', offlineLicense })}
        />
      );
    case 'created':
      return (
        <CreatedOfflineLicense
          license={license}
          offlineLicense={view.offlineLicense}
          onBack={() => setView({ step: 'list' })}
          onDone={onClose}
        />
      );
  }
}

/* ---------------------------------- List ----------------------------------- */

const utcDay = (timestamp: number) => toDateInputValue(new Date(timestamp).toISOString());

function signingBlockedReason(license: LicenseDto) {
  const now = Date.now();

  if (license.suspended_at) return 'This licence is suspended, reactivate it to sign offline licences.';
  if (new Date(license.expiration_date).getTime() <= now) return 'This licence has expired.';

  // The backend rounds expiries down to the UTC day, leaving no validity to sign for on the last day.
  if (toDateInputValue(license.expiration_date) <= utcDay(now)) {
    return 'This licence expires today, extend it to sign offline licences.';
  }

  return null;
}

function OfflineLicensesList({ license, onCreate }: { license: LicenseDto; onCreate: () => void }) {
  const blockedReason = signingBlockedReason(license);

  return (
    <>
      <Panel.Header>
        <div className="flex flex-col">
          <span>Offline licences</span>
          <p className="text-grey-secondary text-small font-normal">
            Signed licences for air-gapped deployments of {license.organization_name}.
          </p>
        </div>
      </Panel.Header>

      <div className="flex flex-col gap-md">
        <div className="flex items-center justify-between gap-md">
          <span className="text-grey-secondary text-xs">{blockedReason}</span>
          <Button variant="primary" size="small" onClick={onCreate} disabled={blockedReason !== null}>
            <Icon icon="plus" className="size-4" />
            New offline licence
          </Button>
        </div>

        <SuspenseQuery
          query={listOfflineLicensesQueryOptions(license.id)}
          fallback={<OfflineLicensesSkeleton />}
          errorComponent={OfflineLicensesError}
        >
          {(offlineLicenses) => <OfflineLicensesRows offlineLicenses={offlineLicenses} />}
        </SuspenseQuery>
      </div>

      <Panel.Footer>
        <Panel.FooterButton isCloseButton label="Close" />
      </Panel.Footer>
    </>
  );
}

function OfflineLicensesRows({ offlineLicenses }: { offlineLicenses: OfflineLicenseDto[] }) {
  if (offlineLicenses.length === 0) {
    return (
      <div className="border-grey-border flex flex-col items-center gap-xs rounded-lg border border-dashed p-xl text-center">
        <Typo variant="subtitle1">No offline licences yet</Typo>
        <p className="text-grey-secondary text-s">Sign one to run Marble without access to the licence server.</p>
      </div>
    );
  }

  const now = Date.now();
  const newestFirst = [...offlineLicenses].sort((a, b) => b.signed_at.localeCompare(a.signed_at));

  return (
    <ul className="divide-y divide-grey-border border-grey-border flex flex-col rounded-lg border">
      {newestFirst.map((offlineLicense) => {
        const expired = new Date(offlineLicense.expiration_date).getTime() <= now;

        return (
          <li key={offlineLicense.id} className="flex flex-col gap-sm p-md">
            <div className="flex items-center justify-between gap-md">
              <div className="flex flex-col">
                <span className="text-grey-primary text-s tabular-nums">
                  Valid until {formatExpiryDate(offlineLicense.expiration_date)}
                </span>
                <span className="text-grey-secondary text-xs tabular-nums">
                  Signed {formatDate(offlineLicense.signed_at)} · {enabledCount(offlineLicense.entitlements)}/
                  {ENTITLEMENT_TOTAL} entitlements
                </span>
              </div>
              <Tag color={expired ? 'red' : 'green'} size="small">
                {expired ? 'Expired' : 'Valid'}
              </Tag>
            </div>
            <SecretValue value={offlineLicense.token} label="offline licence" className="w-full" />
          </li>
        );
      })}
    </ul>
  );
}

function OfflineLicensesSkeleton() {
  return (
    <ul className="divide-y divide-grey-border border-grey-border flex flex-col rounded-lg border">
      {Array.from({ length: 2 }).map((_, index) => (
        <li key={index} className="flex flex-col gap-sm p-md">
          <div className="bg-grey-background-light h-3.5 w-40 animate-pulse rounded" />
          <div className="bg-grey-background-light h-7 w-full animate-pulse rounded-md" />
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------- Form ----------------------------------- */

function OfflineLicenseForm({
  license,
  onBack,
  onCreated,
}: {
  license: LicenseDto;
  onBack: () => void;
  onCreated: (offlineLicense: OfflineLicenseDto) => void;
}) {
  const createMutation = useMutation(createOfflineLicense());
  const firstAllowedDay = utcDay(Date.now() + DAY_MS);
  const lastAllowedDay = toDateInputValue(license.expiration_date);

  const form = useForm({
    defaultValues: {
      expiration_date: lastAllowedDay,
      entitlements: license.license_entitlements,
    },
    onSubmit: ({ value }) =>
      createMutation.mutate(
        {
          licenseId: license.id,
          expiration_date: new Date(value.expiration_date).toISOString(),
          entitlements: value.entitlements,
        },
        { onSuccess: onCreated },
      ),
  });

  return (
    <>
      <Panel.Header>
        <div className="flex flex-col">
          <span>New offline licence</span>
          <p className="text-grey-secondary text-small font-normal">
            Prefilled from the licence of {license.organization_name}. Entitlements can be narrowed or extended.
          </p>
        </div>
      </Panel.Header>

      <form
        id={FORM_ID}
        className="flex flex-col gap-lg"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          form.handleSubmit();
        }}
      >
        <form.Field
          name="expiration_date"
          validators={{ onChange: ({ value }) => (value ? undefined : 'An expiration date is required.') }}
        >
          {(field) => (
            <Field label="Valid until">
              <Input
                type="date"
                min={firstAllowedDay}
                max={lastAllowedDay}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onBlur={field.handleBlur}
              />
            </Field>
          )}
        </form.Field>

        <form.Field name="entitlements">
          {(field) => <EntitlementsField value={field.state.value} onChange={field.handleChange} />}
        </form.Field>

        {createMutation.error ? (
          <div className="border-red-border bg-red-background-light text-red-primary flex items-center gap-sm rounded-md border p-md">
            <Icon icon="warning" className="size-5 shrink-0" />
            <span className="text-s">{createMutation.error.message}</span>
          </div>
        ) : null}
      </form>

      <Panel.Footer>
        <Panel.FooterButton label="Back" onClick={onBack} />
        <form.Subscribe selector={(formState) => formState.canSubmit}>
          {(canSubmit) => (
            <Panel.FooterButton
              type="submit"
              form={FORM_ID}
              label="Sign licence"
              variant="primary"
              disabled={!canSubmit}
              isLoading={createMutation.isPending}
            />
          )}
        </form.Subscribe>
      </Panel.Footer>
    </>
  );
}

/* --------------------------------- Created --------------------------------- */

function CreatedOfflineLicense({
  license,
  offlineLicense,
  onBack,
  onDone,
}: {
  license: LicenseDto;
  offlineLicense: OfflineLicenseDto;
  onBack: () => void;
  onDone: () => void;
}) {
  const { copied, copy } = useCopyToClipboard();

  return (
    <>
      <Panel.Header>
        <div className="flex flex-col">
          <span>Offline licence signed</span>
          <p className="text-grey-secondary text-small font-normal">
            Copy the token and set it as the offline licence of the {license.organization_name} deployment.
          </p>
        </div>
      </Panel.Header>

      <div className="flex flex-col gap-md">
        <div className="border-green-border bg-green-background-light text-green-primary flex items-center gap-sm rounded-md border p-md">
          <Icon icon="tick" className="size-5 shrink-0" />
          <span className="text-s">Valid until {formatExpiryDate(offlineLicense.expiration_date)}.</span>
        </div>

        <div className="flex flex-col gap-xs">
          <div className="flex items-center justify-between gap-md">
            <span className="text-grey-primary text-s font-medium">Token</span>
            <Button variant="secondary" size="small" onClick={() => copy(offlineLicense.token)}>
              <Icon icon={copied ? 'tick' : 'copy'} className={cn('size-4', copied && 'text-green-primary')} />
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <pre className="border-grey-border bg-surface-page text-grey-primary max-h-80 overflow-y-auto rounded-md border p-sm font-mono text-xs break-all whitespace-pre-wrap">
            {offlineLicense.token}
          </pre>
        </div>
      </div>

      <Panel.Footer>
        <Panel.FooterButton label="Back to list" onClick={onBack} />
        <Panel.FooterButton label="Done" variant="primary" onClick={onDone} />
      </Panel.Footer>
    </>
  );
}
