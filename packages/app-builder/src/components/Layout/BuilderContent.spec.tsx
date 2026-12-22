import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BuilderContent } from './BuilderContent';

const layout = vi.hoisted(() => ({ organization: null as { id: string } | null }));
vi.mock('@app-builder/hooks/routes-layout-data', () => ({
  useBuilderLayoutData: () => ({ user: {}, organizations: [], organization: layout.organization }),
}));
vi.mock('@app-builder/components/ForbiddenPage', () => ({ ForbiddenPage: () => <p>forbidden</p> }));

afterEach(cleanup);

function renderAt(path: '/open' | '/restricted') {
  const root = createRootRoute({ component: BuilderContent });
  const routeTree = root.addChildren([
    createRoute({
      getParentRoute: () => root,
      path: '/open',
      staticData: { availableWithoutAccess: true },
      component: () => <p>open page</p>,
    }),
    createRoute({ getParentRoute: () => root, path: '/restricted', component: () => <p>restricted page</p> }),
  ]);
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
  return render(<RouterProvider router={router} />);
}

describe('BuilderContent', () => {
  it.each([
    { access: 'denied', organization: null, path: '/open', shown: 'open page' },
    { access: 'denied', organization: null, path: '/restricted', shown: 'forbidden' },
    { access: 'granted', organization: { id: 'org' }, path: '/restricted', shown: 'restricted page' },
  ] as const)('shows "$shown" on $path when the organization is $access', async ({ organization, path, shown }) => {
    layout.organization = organization;
    const { container } = renderAt(path);
    await screen.findByText(shown);
    expect(container.textContent).toBe(shown);
  });
});
