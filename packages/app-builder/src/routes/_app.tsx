import { DevLanguageShortcut } from '@app-builder/components/DevLanguageShortcut';
import { useSegmentPageTracking } from '@app-builder/services/segment';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { Tooltip } from 'ui-design-system';

export const Route = createFileRoute('/_app')({
  component: App,
});

function App() {
  useSegmentPageTracking();

  return (
    <Tooltip.Provider>
      <DevLanguageShortcut />
      <Outlet />
    </Tooltip.Provider>
  );
}
