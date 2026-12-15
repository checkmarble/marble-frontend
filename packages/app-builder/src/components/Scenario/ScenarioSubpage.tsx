import { useDetectionScenarioData } from '@app-builder/hooks/routes-layout-data';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { Link } from '@tanstack/react-router';
import { type ReactNode } from 'react';
import { Icon, type IconName } from 'ui-icons';

/** The heading of a page under a scenario: a link back to the scenario, then the page title. */
export function ScenarioSubpageHeading({ title, children }: { title: string; children?: ReactNode }) {
  const { currentScenario } = useDetectionScenarioData();
  return (
    <div className="flex flex-col items-start gap-sm">
      <Link
        to="/detection/scenarios/$scenarioId"
        params={{ scenarioId: fromUUIDtoSUUID(currentScenario.id) }}
        className="text-s hover:bg-grey-background-light inline-flex h-7 items-center gap-xs rounded-md px-sm font-medium"
      >
        <Icon icon="arrow-left" aria-hidden className="size-3.5 rtl:rotate-180" />
        {currentScenario.name}
      </Link>
      <h1 className="text-l font-semibold">{title}</h1>
      {children}
    </div>
  );
}

export function ScenarioSubpageEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-surface-card border-grey-border flex flex-col items-center gap-xs rounded-lg border px-lg py-2xl text-center">
      <span className="bg-purple-background-light text-purple-primary mb-sm inline-flex size-10 items-center justify-center rounded-full">
        <Icon icon={icon} aria-hidden className="size-5" />
      </span>
      <span className="text-m font-semibold">{title}</span>
      <span className="text-s text-grey-secondary">{description}</span>
      {action ? <div className="mt-sm">{action}</div> : null}
    </div>
  );
}
