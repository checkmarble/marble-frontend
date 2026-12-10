import type { LicenseEntitlementsDto } from 'marble-api/generated/backoffice-api';
import { type ReactNode, useState } from 'react';
import toast from 'react-hot-toast';
import { Button, cn, Switch } from 'ui-design-system';
import { Icon } from 'ui-icons';

type EntitlementKey = keyof LicenseEntitlementsDto;

const ENTITLEMENT_GROUPS: { title: string; items: { key: EntitlementKey; label: string }[] }[] = [
  {
    title: 'Platform',
    items: [
      { key: 'sso', label: 'SSO' },
      { key: 'user_roles', label: 'User roles' },
      { key: 'webhooks', label: 'Webhooks' },
      { key: 'analytics', label: 'Analytics' },
      { key: 'workflows', label: 'Workflows' },
      { key: 'rule_snoozes', label: 'Rule snoozes' },
      { key: 'test_run', label: 'Test run' },
      { key: 'data_enrichment', label: 'Data enrichment' },
      { key: 'user_scoring', label: 'User scoring' },
    ],
  },
  {
    title: 'Screening',
    items: [
      { key: 'sanctions', label: 'Sanctions' },
      { key: 'continuous_screening', label: 'Continuous screening' },
      { key: 'lexisnexis', label: 'LexisNexis' },
    ],
  },
  {
    title: 'Cases',
    items: [
      { key: 'auto_assignment', label: 'Auto-assignment' },
      { key: 'case_ai_assist', label: 'Case AI assist' },
      { key: 'graph_exploration', label: 'Graph exploration' },
    ],
  },
];

const ENTITLEMENT_KEYS = ENTITLEMENT_GROUPS.flatMap((group) => group.items.map((item) => item.key));

export const ENTITLEMENT_TOTAL = ENTITLEMENT_KEYS.length;

export const allEntitlements = (enabled: boolean): LicenseEntitlementsDto => ({
  sso: enabled,
  workflows: enabled,
  analytics: enabled,
  data_enrichment: enabled,
  user_roles: enabled,
  webhooks: enabled,
  rule_snoozes: enabled,
  test_run: enabled,
  sanctions: enabled,
  auto_assignment: enabled,
  case_ai_assist: enabled,
  continuous_screening: enabled,
  user_scoring: enabled,
  lexisnexis: enabled,
  graph_exploration: enabled,
});

export function enabledCount(entitlements: LicenseEntitlementsDto) {
  return ENTITLEMENT_KEYS.reduce((count, key) => count + (entitlements[key] ? 1 : 0), 0);
}

const dateFormatter = new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' });

export function formatDate(iso: string) {
  return dateFormatter.format(new Date(iso));
}

// Licences expire at midnight UTC: in local time, the previous day would show west of UTC.
const expiryDateFormatter = new Intl.DateTimeFormat('en', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatExpiryDate(iso: string) {
  return expiryDateFormatter.format(new Date(iso));
}

export function toDateInputValue(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function useCopyToClipboard() {
  const [copied, setCopied] = useState(false);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Could not copy to the clipboard');
    }
  };

  return { copied, copy };
}

export function SecretValue({
  value,
  label,
  defaultRevealed = false,
  className,
}: {
  value: string;
  label: string;
  defaultRevealed?: boolean;
  className?: string;
}) {
  const [revealed, setRevealed] = useState(defaultRevealed);
  const { copied, copy } = useCopyToClipboard();

  return (
    <span
      className={cn(
        'border-grey-border bg-surface-page inline-flex items-center gap-xs rounded-md border px-sm py-xs',
        className,
      )}
    >
      <span
        className={cn('text-grey-primary font-mono text-xs', revealed ? 'min-w-0 flex-1 truncate' : 'tracking-widest')}
      >
        {revealed ? value : '••••••••'}
      </span>
      <button
        type="button"
        onClick={() => setRevealed((current) => !current)}
        aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
        className="text-grey-secondary hover:text-grey-primary transition-colors"
      >
        <Icon icon={revealed ? 'eye-slash' : 'eye'} className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => copy(value)}
        aria-label={copied ? 'Copied' : `Copy ${label}`}
        className={cn(
          'transition-colors',
          copied ? 'text-green-primary' : 'text-grey-secondary hover:text-grey-primary',
        )}
      >
        <Icon icon={copied ? 'tick' : 'copy'} className="size-4" />
      </button>
    </span>
  );
}

export function EntitlementsField({
  value,
  onChange,
}: {
  value: LicenseEntitlementsDto;
  onChange: (value: LicenseEntitlementsDto) => void;
}) {
  return (
    <div className="flex flex-col gap-sm">
      <div className="flex items-center justify-between gap-md">
        <span className="text-grey-primary text-s font-medium">Entitlements</span>
        <div className="flex items-center gap-xs">
          <Button variant="secondary" size="small" appearance="link" onClick={() => onChange(allEntitlements(true))}>
            Enable all
          </Button>
          <span className="text-grey-border">·</span>
          <Button variant="secondary" size="small" appearance="link" onClick={() => onChange(allEntitlements(false))}>
            Clear
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-md">
        {ENTITLEMENT_GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-xs">
            <span className="text-grey-secondary text-2xs font-semibold uppercase tracking-wider">{group.title}</span>
            <div className="divide-y divide-grey-border border-grey-border flex flex-col rounded-md border px-md">
              {group.items.map((item) => (
                <label key={item.key} className="flex cursor-pointer items-center justify-between gap-md py-sm">
                  <span className="text-grey-primary text-s">{item.label}</span>
                  <Switch
                    checked={value[item.key]}
                    onCheckedChange={(checked) => onChange({ ...value, [item.key]: checked })}
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-xs">
      <span className="text-grey-primary text-s font-medium">{label}</span>
      {children}
    </label>
  );
}
