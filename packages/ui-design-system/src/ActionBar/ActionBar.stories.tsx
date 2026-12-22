import { type Meta, type StoryFn } from '@storybook/react';
import { useState } from 'react';

import { ActionBar, ActionButton } from './ActionBar';

const Story: Meta<typeof ActionBar> = {
  component: ActionBar,
  title: 'ActionBar',
};
export default Story;

const noop = () => {
  // Noop
};

export const Default: StoryFn<typeof ActionBar> = () => (
  <div className="p-md">
    <ActionBar>
      <ActionButton icon="edit" text="Edit" onClick={noop} />
      <ActionButton icon="copy" text="Duplicate" onClick={noop} />
      <ActionButton icon="delete" text="Delete" onClick={noop} />
    </ActionBar>
  </div>
);

export const WithMore: StoryFn<typeof ActionBar> = () => (
  <div className="p-md">
    <ActionBar more={{ icon: 'more-menu', onClick: noop }}>
      <ActionButton icon="edit" text="Edit" onClick={noop} />
      <ActionButton icon="copy" text="Duplicate" onClick={noop} />
      <ActionButton icon="delete" text="Delete" onClick={noop} />
    </ActionBar>
  </div>
);

export const WithDisabledAction: StoryFn<typeof ActionBar> = () => (
  <div className="p-md">
    <ActionBar>
      <ActionButton icon="edit" text="Edit" onClick={noop} />
      <ActionButton icon="copy" text="Duplicate" onClick={noop} />
      <ActionButton icon="delete" text="Delete" disabled onClick={noop} />
    </ActionBar>
  </div>
);

function RemovedAction() {
  return null;
}

function DisappearingAction() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return <ActionButton icon="plus" text="Create SAR" onClick={() => setVisible(false)} />;
}

export const WithRemovedAction: StoryFn<typeof ActionBar> = () => (
  <div className="flex flex-col items-start gap-lg p-md">
    <ActionBar>
      <DisappearingAction />
      <ActionButton icon="plus" text="Enrich KYC profile" onClick={noop} />
    </ActionBar>
    <ActionBar>
      <ActionButton icon="edit" text="Edit" onClick={noop} />
      <RemovedAction />
      <ActionButton icon="delete" text="Delete" onClick={noop} />
    </ActionBar>
    <ActionBar>
      <ActionButton icon="edit" text="Edit" onClick={noop} />
      <RemovedAction />
    </ActionBar>
  </div>
);
