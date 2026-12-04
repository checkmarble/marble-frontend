import { type BreadCrumbProps } from '@app-builder/components/Breadcrumbs';
import { type FunctionComponent } from 'react';

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    BreadCrumbs?: FunctionComponent<BreadCrumbProps<never>>[];
    alignment?: 'reverse' | 'default';
    hideTabs?: boolean;
    showCreateRulesetButton?: boolean;
  }
}
