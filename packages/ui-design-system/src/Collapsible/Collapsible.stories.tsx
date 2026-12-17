import { type Meta, type StoryFn } from '@storybook/react';

import { Collapsible } from './Collapsible';

type StoryArgs = Pick<React.ComponentProps<typeof Collapsible.Title>, 'iconPosition' | 'size'> &
  Pick<React.ComponentProps<typeof Collapsible.Container>, 'variant'>;

const Story: Meta<StoryArgs> = {
  title: 'Collapsible',
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['default', 'plain'],
    },
    iconPosition: {
      control: 'inline-radio',
      options: ['hidden', 'left', 'right'],
    },
    size: {
      control: 'inline-radio',
      options: ['default', 'small', 'xs', 'null'],
    },
  },
};
export default Story;

export const Default: StoryFn<StoryArgs> = ({ variant, iconPosition, size }) => (
  <Collapsible.Container variant={variant}>
    <Collapsible.Title iconPosition={iconPosition} size={size}>
      Hello
    </Collapsible.Title>
    <Collapsible.Content>
      <div>World</div>
    </Collapsible.Content>
  </Collapsible.Container>
);
Default.args = {
  variant: 'default',
  iconPosition: 'right',
  size: 'default',
};

export const Plain: StoryFn<StoryArgs> = ({ iconPosition }) => (
  <Collapsible.Container variant="plain">
    <Collapsible.Title iconPosition={iconPosition}>Hello</Collapsible.Title>
    <Collapsible.Content>
      <div>World</div>
    </Collapsible.Content>
  </Collapsible.Container>
);
Plain.args = {
  iconPosition: 'right',
};
