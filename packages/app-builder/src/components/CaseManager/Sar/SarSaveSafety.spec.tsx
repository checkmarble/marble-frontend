import { adaptSar, type Sar } from '@app-builder/models/sar';
import draftDto from '@app-builder/models/sar-fixtures/declaration.draft.json';
import specDto from '@app-builder/models/sar-fixtures/spec.tracfin.json';
import { adaptSarSchema, sarInputTextField } from '@app-builder/models/sar-schema';
import { sarQueryKey } from '@app-builder/queries/sar/sar';
import { updateSarStructuredContextFn } from '@app-builder/server-fns/sar';
import { SAR_CAPABILITIES, SarCapabilitiesContext } from '@app-builder/services/sar-capabilities';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createBrowserHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useNavigate,
} from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { mockResizeObserver } from 'jsdom-testing-mocks';
import { type SarDeclarationDto, type SarSpecDto } from 'marble-api';
import toast, { Toaster } from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { SarLeaveGuard } from './SarSaveStatus';
import { SarStructuredContext } from './SarStructuredContext';

vi.mock('@app-builder/server-fns/sar', () => ({
  markSarReviewedFn: vi.fn(),
  rewriteSarStructuredContextSectionFn: vi.fn(),
  updateSarInputTextFn: vi.fn(),
  updateSarStructuredContextFn: vi.fn(),
}));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join(',')}` : key,
    i18n: { language: 'en' },
  }),
}));
mockResizeObserver();

const baseDraft = adaptSar(draftDto as SarDeclarationDto);
const schema = adaptSarSchema(specDto as SarSpecDto);
const narrativeField = sarInputTextField(schema)!;

function createClient() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return queryClient;
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: false,
    media,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  toast.remove();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('SAR edit safety and save progress', () => {
  it('blocks TanStack Router step changes and case navigation when dirty, while allowing Facts/Context tab switches', async () => {
    const queryClient = createClient();
    const rootRoute = createRootRoute({ component: () => <Outlet /> });

    function SarRoutePage() {
      const navigate = useNavigate();
      return (
        <>
          <SarLeaveGuard sarId={baseDraft.id} />
          <SarStructuredContext sar={baseDraft} field={narrativeField} />
          <button
            type="button"
            onClick={() =>
              void navigate({
                to: '/cases/s/$caseId/sar',
                params: { caseId: 'case-1' },
                search: { step: 'draft', tab: 'facts' },
              })
            }
          >
            Switch to Facts
          </button>
          <button
            type="button"
            onClick={() =>
              void navigate({
                to: '/cases/s/$caseId/sar',
                params: { caseId: 'case-1' },
                search: { step: 'inputs' },
              })
            }
          >
            Go to Inputs
          </button>
          <button
            type="button"
            onClick={() => void navigate({ to: '/cases/s/$caseId/principal', params: { caseId: 'case-1' } })}
          >
            Go to Case
          </button>
        </>
      );
    }

    const sarRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/cases/s/$caseId/sar',
      validateSearch: (search: Record<string, unknown>) => ({
        step: typeof search['step'] === 'string' ? search['step'] : 'draft',
        tab: typeof search['tab'] === 'string' ? search['tab'] : undefined,
      }),
      component: SarRoutePage,
    });
    const caseRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/cases/s/$caseId/principal',
      component: () => <div>Case principal page</div>,
    });

    const previousUrl = window.location.href;
    window.history.replaceState(null, '', '/cases/s/case-1/sar?step=draft&tab=context');
    const history = createBrowserHistory();
    onTestFinished(() => {
      history.destroy();
      window.history.replaceState(null, '', previousUrl);
    });
    const router = createRouter({
      routeTree: rootRoute.addChildren([sarRoute, caseRoute]),
      history,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <Toaster />
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const textarea = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    fireEvent.change(textarea, { target: { value: 'Unsaved router analysis' } });

    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Facts' }));
    await waitFor(() => expect(router.state.location.search).toEqual({ step: 'draft', tab: 'facts' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Go to Inputs' }));
    const stepDialog = await screen.findByRole('dialog');
    fireEvent.click(within(stepDialog).getByRole('button', { name: 'sar:save.leave.stay' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.pathname).toBe('/cases/s/case-1/sar');

    queryClient.setQueryData(sarQueryKey(baseDraft.id), { ...baseDraft, status: 'in_review' });
    const lockedUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(lockedUnload);
    expect(lockedUnload.defaultPrevented).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Go to Inputs' }));
    await waitFor(() => expect(router.state.location.search).toEqual({ step: 'inputs' }));

    queryClient.setQueryData(sarQueryKey(baseDraft.id), baseDraft);
    fireEvent.click(screen.getByRole('button', { name: 'Go to Case' }));
    const caseDialog = await screen.findByRole('dialog');
    fireEvent.click(within(caseDialog).getByRole('button', { name: 'sar:save.leave.discard' }));
    expect(await screen.findByText('Case principal page')).toBeTruthy();
  });

  it('protects unsaved edits in two-section Structured context (Analysis and Actions) until saved', async () => {
    const queryClient = createClient();
    const structuredDraft: Sar = {
      ...baseDraft,
      structuredContext: {
        analysis: {
          text: 'Initial analysis',
          draftText: 'Initial analysis',
          origin: 'llm',
          reviewed: false,
          humanValue: false,
          maxLength: 15000,
          updatedAt: null,
        },
        actions: {
          text: 'Initial actions',
          draftText: 'Initial actions',
          origin: 'llm',
          reviewed: false,
          humanValue: false,
          maxLength: 8000,
          updatedAt: null,
        },
        composedMaxLength: 23000,
        composedLength: 31,
        rewriteSupported: false,
      },
    };
    queryClient.setQueryData(sarQueryKey(structuredDraft.id), structuredDraft);
    const savedSar: Sar = {
      ...structuredDraft,
      version: structuredDraft.version + 1,
      structuredContext: {
        ...structuredDraft.structuredContext!,
        actions: {
          ...structuredDraft.structuredContext!.actions,
          text: 'Frozen account',
          origin: 'manual',
          humanValue: true,
        },
      },
    };
    vi.mocked(updateSarStructuredContextFn).mockResolvedValueOnce({ sar: savedSar });

    const rootRoute = createRootRoute({ component: () => <Outlet /> });
    const sarRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/cases/s/$caseId/sar',
      component: () => (
        <SarCapabilitiesContext value={{ ...SAR_CAPABILITIES, structuredContext: true }}>
          <SarLeaveGuard sarId={structuredDraft.id} />
          <SarStructuredContext sar={structuredDraft} field={narrativeField} />
        </SarCapabilitiesContext>
      ),
    });
    const previousUrl = window.location.href;
    window.history.replaceState(null, '', '/cases/s/case-1/sar');
    const history = createBrowserHistory();
    onTestFinished(() => {
      history.destroy();
      window.history.replaceState(null, '', previousUrl);
    });
    const router = createRouter({ routeTree: rootRoute.addChildren([sarRoute]), history });

    render(
      <QueryClientProvider client={queryClient}>
        <Toaster />
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const actionsInput = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.actions' });
    fireEvent.change(actionsInput, { target: { value: 'Frozen account' } });
    const dirtyUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyUnload);
    expect(dirtyUnload.defaultPrevented).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));
    await waitFor(() =>
      expect(updateSarStructuredContextFn).toHaveBeenCalledWith({
        data: {
          sarId: structuredDraft.id,
          version: structuredDraft.version,
          section: 'actions',
          text: 'Frozen account',
        },
      }),
    );
    const cleanUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanUnload);
    expect(cleanUnload.defaultPrevented).toBe(false);
  });
});
