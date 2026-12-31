import { type Meta, type StoryFn } from '@storybook/react';

import { AgentCompanion, type AgentCompanionProps } from './AgentCompanion';

const Story: Meta<AgentCompanionProps> = {
  component: AgentCompanion,
  title: 'AgentCompanion',
  args: {
    working: false,
    size: 120,
    softness: 0.82,
    restTurn: 12,
    restTilt: -12,
    trackingDistance: 100,
  },
  argTypes: {
    working: { control: 'boolean' },
    size: { control: { type: 'range', min: 16, max: 240, step: 4 } },
    softness: { control: { type: 'range', min: 0, max: 1, step: 0.01 } },
    restTurn: { control: { type: 'range', min: -45, max: 45, step: 1 } },
    restTilt: { control: { type: 'range', min: -30, max: 30, step: 1 } },
    trackingDistance: { control: { type: 'range', min: 0, max: 400, step: 10 } },
  },
};
export default Story;

const Template: StoryFn<AgentCompanionProps> = (args) => {
  return (
    <div className="p-16">
      <AgentCompanion {...args} />
    </div>
  );
};

export const Idle = Template.bind({});

export const Working = Template.bind({});
Working.args = { working: true };

export const Sizes: StoryFn<AgentCompanionProps> = (args) => {
  return (
    <div className="flex items-end gap-lg p-16">
      {[20, 28, 40, 56, 96].map((size) => (
        <AgentCompanion key={size} {...args} size={size} />
      ))}
    </div>
  );
};
Sizes.args = { working: true };
