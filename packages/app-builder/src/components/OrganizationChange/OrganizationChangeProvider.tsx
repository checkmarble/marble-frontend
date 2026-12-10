import { AppConfigContext } from '@app-builder/contexts/AppConfigContext';
import { OrganizationChangeContext } from '@app-builder/contexts/OrganizationChangeContext';
import type { Organization, UserOrganization } from '@app-builder/models/organization';
import { useChangeOrganizationIdMutation } from '@app-builder/queries/auth/new-organization-id';
import { getSessionIdentityFn } from '@app-builder/server-fns/auth';
import { getFirebaseAuthClient } from '@app-builder/services/auth/firebase-auth-client';
import {
  ORGANIZATION_CHANGE_CHANNEL,
  resolveCrossTabSession,
  signedOutTabHref,
} from '@app-builder/utils/cross-tab-session';
import { useCsrfToken } from '@app-builder/utils/csrf-client';
import { withOrganizationChangeLock } from '@app-builder/utils/organization-change-lock';
import { focusManager, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useSpinDelay } from 'spin-delay';
import { z } from 'zod/v4';
import {
  OrganizationChangeModal,
  type OrganizationChangeModalPhase,
  OrganizationSwitchingModal,
} from './OrganizationChangeModal';

const RECOVERY_TIMEOUT_MS = 10_000;
const SWITCHING_MODAL_DELAY_MS = 500;

const organizationChangeMessageSchema = z.object({
  status: z.enum(['started', 'committed', 'cancelled']),
  transitionId: z.string(),
  sourceTabId: z.string(),
  fromOrganizationId: z.string(),
  toOrganizationId: z.string(),
  startedAt: z.number(),
});

const sessionCheckMessageSchema = z.object({
  status: z.literal('check'),
  sourceTabId: z.string(),
});

const channelMessageSchema = z.union([organizationChangeMessageSchema, sessionCheckMessageSchema]);

type OrganizationChangeMessage = z.infer<typeof organizationChangeMessageSchema>;
type OrganizationTransition = Omit<OrganizationChangeMessage, 'status'>;

interface OrganizationTransitionState extends OrganizationTransition {
  phase: OrganizationChangeModalPhase;
  silent?: boolean;
}

interface OrganizationChangeProviderProps {
  children: React.ReactNode;
  currentOrganizationId: string;
  currentOrganization: Organization | null;
  organizations: UserOrganization[];
  currentUserEmail?: string;
  authProvider?: 'firebase' | 'oidc';
}

function supportsBroadcastChannel() {
  return typeof window !== 'undefined' && 'BroadcastChannel' in window;
}

export function OrganizationChangeProvider({
  children,
  currentOrganizationId,
  currentOrganization,
  organizations,
  currentUserEmail,
  authProvider,
}: OrganizationChangeProviderProps) {
  const { t } = useTranslation('navigation');
  const appConfig = AppConfigContext.useValue();
  const router = useRouter();
  const queryClient = useQueryClient();
  const csrf = useCsrfToken();
  const getSessionIdentity = useServerFn(getSessionIdentityFn);
  const changeOrganizationIdMutation = useChangeOrganizationIdMutation();
  const [transition, setTransition] = useState<OrganizationTransitionState | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const isSessionProtected = transition !== null || signingOut;
  const [switchingToOrganizationId, setSwitchingToOrganizationId] = useState<string | null>(null);
  const isUserSwitchInProgress =
    switchingToOrganizationId !== null && (transition === null || transition.silent === true);
  const showSwitchingModal = useSpinDelay(isUserSwitchInProgress, {
    delay: SWITCHING_MODAL_DELAY_MS,
    minDuration: 0,
  });
  const transitionRef = useRef<OrganizationTransitionState | null>(null);
  const wasSilentSwitchRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const tabIdRef = useRef<string | null>(null);
  const loggedOutRef = useRef(false);

  const setCurrentTransition = useCallback((nextTransition: OrganizationTransitionState | null) => {
    transitionRef.current = nextTransition;
    setTransition(nextTransition);
  }, []);

  const revealCurrentTransition = useCallback(() => {
    const activeTransition = transitionRef.current;
    if (!activeTransition) return false;
    setCurrentTransition({ ...activeTransition, phase: 'decision', silent: false });
    return true;
  }, [setCurrentTransition]);

  const getTabId = useCallback(() => {
    tabIdRef.current ??= crypto.randomUUID();
    return tabIdRef.current;
  }, []);

  const createTransition = useCallback(
    (fromOrganizationId: string, toOrganizationId: string): OrganizationTransition => ({
      transitionId: crypto.randomUUID(),
      sourceTabId: getTabId(),
      fromOrganizationId,
      toOrganizationId,
      startedAt: Date.now(),
    }),
    [getTabId],
  );

  const broadcast = useCallback((status: OrganizationChangeMessage['status'], value: OrganizationTransition) => {
    channelRef.current?.postMessage({ ...value, status } satisfies OrganizationChangeMessage);
  }, []);

  const fetchSessionIdentity = useCallback(async () => {
    return getSessionIdentity();
  }, [getSessionIdentity]);

  // One cookie is shared by every tab. Clearing it would also sign out the tab
  // that just signed in, so this tab only leaves the previous user's screen.
  const logoutThisTab = useCallback(() => {
    if (loggedOutRef.current) return;
    loggedOutRef.current = true;
    setSigningOut(true);
    window.location.replace(signedOutTabHref());
  }, []);

  const sessionAction = useCallback(
    (session: { organizationId: string; email: string | null }) => {
      return resolveCrossTabSession(
        { organizationId: currentOrganizationId, email: currentUserEmail },
        { organizationId: session.organizationId, email: session.email ?? undefined },
      );
    },
    [currentOrganizationId, currentUserEmail],
  );

  const reconcileWithSessionOrganization = useCallback(
    (organizationId: string) => {
      if (organizationId === currentOrganizationId) {
        setCurrentTransition(null);
        return;
      }

      const activeTransition = transitionRef.current;
      const reconciledTransition =
        activeTransition?.toOrganizationId === organizationId
          ? activeTransition
          : {
              ...createTransition(currentOrganizationId, organizationId),
              phase: 'decision' as const,
            };

      setCurrentTransition({ ...reconciledTransition, phase: 'decision' });
    },
    [createTransition, currentOrganizationId, setCurrentTransition],
  );

  const reconcileFromServer = useCallback(async () => {
    const transitionAtStart = transitionRef.current;
    try {
      const session = await fetchSessionIdentity();
      const action = sessionAction(session);
      if (action === 'logout') {
        logoutThisTab();
        return;
      }
      if (transitionRef.current !== transitionAtStart) return;
      if (action === 'none') {
        setCurrentTransition(null);
        return;
      }
      reconcileWithSessionOrganization(session.organizationId);
    } catch {
      // Authentication redirects are handled by the server function. Keep the
      // current protection state until navigation completes or recovery retries.
    }
  }, [fetchSessionIdentity, logoutThisTab, reconcileWithSessionOrganization, sessionAction, setCurrentTransition]);

  const handleChannelMessage = useCallback(
    (event: MessageEvent<unknown>) => {
      const parsedMessage = channelMessageSchema.safeParse(event.data);
      if (!parsedMessage.success) return;

      const message = parsedMessage.data;
      if (message.status === 'check') {
        if (message.sourceTabId === tabIdRef.current) return;
        const activeTransition = transitionRef.current;
        if (activeTransition?.phase === 'pending' || activeTransition?.phase === 'returning') return;
        void reconcileFromServer();
        return;
      }

      const activeTransition = transitionRef.current;
      if (
        activeTransition &&
        activeTransition.transitionId !== message.transitionId &&
        activeTransition.startedAt > message.startedAt
      ) {
        return;
      }

      const nextTransition: OrganizationTransition = {
        transitionId: message.transitionId,
        sourceTabId: message.sourceTabId,
        fromOrganizationId: currentOrganizationId,
        toOrganizationId: message.toOrganizationId,
        startedAt: message.startedAt,
      };

      if (message.status === 'started') {
        setCurrentTransition({ ...nextTransition, phase: 'pending' });
        return;
      }

      if (message.status === 'cancelled') {
        if (activeTransition?.transitionId === message.transitionId) {
          void reconcileFromServer();
        }
        return;
      }

      if (message.toOrganizationId === currentOrganizationId) {
        setCurrentTransition(null);
        return;
      }

      setCurrentTransition({ ...nextTransition, phase: 'decision' });
    },
    [currentOrganizationId, reconcileFromServer, setCurrentTransition],
  );

  useEffect(() => {
    const reconcileVisibleTab = () => {
      if (document.visibilityState !== 'visible') return;
      const activeTransition = transitionRef.current;
      if (activeTransition?.phase === 'pending' || activeTransition?.phase === 'returning') return;
      void reconcileFromServer();
    };

    document.addEventListener('visibilitychange', reconcileVisibleTab);
    window.addEventListener('pageshow', reconcileVisibleTab);
    void reconcileFromServer();

    let channel: BroadcastChannel | null = null;
    if (supportsBroadcastChannel()) {
      const tabId = getTabId();
      channel = new BroadcastChannel(ORGANIZATION_CHANGE_CHANNEL);
      channelRef.current = channel;
      channel.addEventListener('message', handleChannelMessage);
      channel.postMessage({ status: 'check', sourceTabId: tabId } satisfies z.infer<typeof sessionCheckMessageSchema>);
    }

    return () => {
      document.removeEventListener('visibilitychange', reconcileVisibleTab);
      window.removeEventListener('pageshow', reconcileVisibleTab);
      if (!channel) return;
      channel.removeEventListener('message', handleChannelMessage);
      channel.close();
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, [getTabId, handleChannelMessage, reconcileFromServer]);

  useEffect(() => {
    if (!isSessionProtected) return;

    focusManager.setFocused(false);
    void queryClient.cancelQueries();
    const keepQueriesPaused = () => focusManager.setFocused(false);
    window.addEventListener('focus', keepQueriesPaused);

    return () => {
      window.removeEventListener('focus', keepQueriesPaused);
      focusManager.setFocused(undefined);
    };
  }, [queryClient, isSessionProtected]);

  useEffect(() => {
    if (transition?.phase === 'decision' && transition.toOrganizationId === currentOrganizationId) {
      setCurrentTransition(null);
    }
  }, [currentOrganizationId, setCurrentTransition, transition]);

  useEffect(() => {
    const isSilentSwitch = transition?.silent === true;
    if (wasSilentSwitchRef.current && !isSilentSwitch) {
      setSwitchingToOrganizationId(null);
    }
    wasSilentSwitchRef.current = isSilentSwitch;
  }, [transition]);

  useEffect(() => {
    if (transition?.phase !== 'pending') return;
    if (transition.sourceTabId === tabIdRef.current) return;

    const timeout = window.setTimeout(() => {
      void withOrganizationChangeLock(reconcileFromServer);
    }, RECOVERY_TIMEOUT_MS);

    return () => window.clearTimeout(timeout);
  }, [reconcileFromServer, transition]);

  const changeServerOrganization = useCallback(
    async (organizationId: string) => {
      // OIDC authenticates on the server. Only initialize Firebase on demand
      // for a Firebase switch, never while rendering this shared provider.
      const idToken =
        authProvider === 'firebase' ? await getFirebaseAuthClient(appConfig).firebaseIdToken() : undefined;
      const result = await changeOrganizationIdMutation.mutateAsync({
        idToken,
        csrf,
        newOrganizationId: organizationId,
      });
      if (!result?.redirectTo) return false;
      // The identity provider completes the switch on its way back: the session is unchanged until then.
      window.location.assign(result.redirectTo);
      return true;
    },
    [appConfig, authProvider, changeOrganizationIdMutation, csrf],
  );

  const navigateToSessionOrganization = useCallback(async () => {
    queryClient.removeQueries();
    router.clearCache();
    try {
      await router.navigate({ to: '/app-router', replace: true });
    } finally {
      await router.invalidate({ sync: true });
    }
  }, [queryClient, router]);

  const performUncoordinatedChange = useCallback(
    async (organizationId: string) => {
      const nextTransition = createTransition(currentOrganizationId, organizationId);
      setCurrentTransition({ ...nextTransition, phase: 'pending', silent: true });
      try {
        if (await changeServerOrganization(organizationId)) {
          setCurrentTransition(null);
          return;
        }
        setCurrentTransition({ ...nextTransition, phase: 'decision', silent: true });
        await navigateToSessionOrganization();
      } catch {
        await reconcileFromServer();
        if (!revealCurrentTransition()) {
          toast.error(t('organization_change.switch_error'));
        }
      }
    },
    [
      changeServerOrganization,
      createTransition,
      currentOrganizationId,
      navigateToSessionOrganization,
      reconcileFromServer,
      revealCurrentTransition,
      setCurrentTransition,
      t,
    ],
  );

  const requestOrganizationChange = useCallback(
    (organizationId: string) => {
      if (organizationId === currentOrganizationId) return;

      setSwitchingToOrganizationId(organizationId);

      void withOrganizationChangeLock(async () => {
        try {
          if (transitionRef.current) return;

          const session = await fetchSessionIdentity().catch(() => undefined);
          if (!session) {
            toast.error(t('organization_change.switch_error'));
            return;
          }

          if (sessionAction(session) === 'logout') {
            logoutThisTab();
            return;
          }

          if (session.organizationId !== currentOrganizationId) {
            reconcileWithSessionOrganization(session.organizationId);
            return;
          }

          if (!supportsBroadcastChannel() || !channelRef.current) {
            await performUncoordinatedChange(organizationId);
            return;
          }

          const nextTransition = createTransition(currentOrganizationId, organizationId);
          setCurrentTransition({ ...nextTransition, phase: 'pending', silent: true });
          broadcast('started', nextTransition);

          try {
            if (await changeServerOrganization(organizationId)) {
              broadcast('cancelled', nextTransition);
              setCurrentTransition(null);
              return;
            }
          } catch {
            broadcast('cancelled', nextTransition);
            await reconcileFromServer();
            revealCurrentTransition();
            toast.error(t('organization_change.switch_error'));
            return;
          }

          broadcast('committed', nextTransition);
          setCurrentTransition({ ...nextTransition, phase: 'decision', silent: true });
          try {
            await navigateToSessionOrganization();
          } catch {
            revealCurrentTransition();
            toast.error(t('organization_change.switch_error'));
          }
        } finally {
          if (!transitionRef.current?.silent) {
            setSwitchingToOrganizationId(null);
          }
        }
      });
    },
    [
      broadcast,
      changeServerOrganization,
      createTransition,
      currentOrganizationId,
      fetchSessionIdentity,
      logoutThisTab,
      navigateToSessionOrganization,
      performUncoordinatedChange,
      reconcileFromServer,
      reconcileWithSessionOrganization,
      revealCurrentTransition,
      sessionAction,
      setCurrentTransition,
      t,
    ],
  );

  const acceptNextOrganization = useCallback(() => {
    void (async () => {
      try {
        const session = await fetchSessionIdentity();
        if (sessionAction(session) === 'logout') {
          logoutThisTab();
          return;
        }

        if (session.organizationId === currentOrganizationId) {
          setCurrentTransition(null);
          return;
        }

        const activeTransition = transitionRef.current;
        if (activeTransition && activeTransition.toOrganizationId !== session.organizationId) {
          reconcileWithSessionOrganization(session.organizationId);
          return;
        }

        await navigateToSessionOrganization();
      } catch {
        toast.error(t('organization_change.switch_error'));
      }
    })();
  }, [
    currentOrganizationId,
    fetchSessionIdentity,
    logoutThisTab,
    navigateToSessionOrganization,
    reconcileWithSessionOrganization,
    sessionAction,
    setCurrentTransition,
    t,
  ]);

  const returnToPreviousOrganization = useCallback(() => {
    const protectedTransition = transitionRef.current;
    if (!protectedTransition || protectedTransition.phase === 'pending') return;

    setCurrentTransition({ ...protectedTransition, phase: 'returning' });

    void withOrganizationChangeLock(async () => {
      if (transitionRef.current?.transitionId !== protectedTransition.transitionId) return;

      const session = await fetchSessionIdentity().catch(() => undefined);
      if (!session) {
        setCurrentTransition({ ...protectedTransition, phase: 'error' });
        return;
      }

      if (sessionAction(session) === 'logout') {
        logoutThisTab();
        return;
      }

      if (session.organizationId === protectedTransition.fromOrganizationId) {
        setCurrentTransition(null);
        return;
      }

      if (session.organizationId !== protectedTransition.toOrganizationId) {
        reconcileWithSessionOrganization(session.organizationId);
        return;
      }

      const reverseTransition = createTransition(
        protectedTransition.toOrganizationId,
        protectedTransition.fromOrganizationId,
      );
      broadcast('started', reverseTransition);

      try {
        if (await changeServerOrganization(protectedTransition.fromOrganizationId)) {
          // The session stays on the other organization until the identity provider returns: keep the protection.
          broadcast('cancelled', reverseTransition);
          setCurrentTransition(protectedTransition);
          return;
        }
      } catch {
        broadcast('cancelled', reverseTransition);
        setCurrentTransition({ ...protectedTransition, phase: 'error' });
        return;
      }

      broadcast('committed', reverseTransition);
      setCurrentTransition(null);
    });
  }, [
    broadcast,
    changeServerOrganization,
    createTransition,
    fetchSessionIdentity,
    logoutThisTab,
    reconcileWithSessionOrganization,
    sessionAction,
    setCurrentTransition,
  ]);

  const contextValue = useMemo(
    () => ({
      currentOrganizationId,
      organizations,
      changeOrganizationId: requestOrganizationChange,
      isSwitching: isUserSwitchInProgress,
    }),
    [currentOrganizationId, organizations, isUserSwitchInProgress, requestOrganizationChange],
  );

  const getOrganizationName = (organizationId: string) => {
    if (currentOrganization && organizationId === currentOrganization.id) return currentOrganization.name;
    return (
      organizations.find((organization) => organization.id === organizationId)?.name ?? t('organization_change.unknown')
    );
  };

  return (
    <OrganizationChangeContext.Provider value={contextValue}>
      <div className="contents" inert={signingOut || isUserSwitchInProgress || transition?.silent === true}>
        {signingOut ? null : children}
      </div>
      {showSwitchingModal && switchingToOrganizationId ? (
        <OrganizationSwitchingModal organizationName={getOrganizationName(switchingToOrganizationId)} />
      ) : null}
      {transition && !transition.silent && !signingOut ? (
        <OrganizationChangeModal
          phase={transition.phase}
          previousOrganizationName={getOrganizationName(transition.fromOrganizationId)}
          nextOrganizationName={getOrganizationName(transition.toOrganizationId)}
          onAcceptNextOrganization={acceptNextOrganization}
          onReturnToPreviousOrganization={returnToPreviousOrganization}
        />
      ) : null}
    </OrganizationChangeContext.Provider>
  );
}
