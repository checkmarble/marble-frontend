import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Collapsible } from './Collapsible';

describe('Collapsible', () => {
  it('should render successfully', async () => {
    render(
      <Collapsible.Container aria-label="collapsible">
        <Collapsible.Title>Hello</Collapsible.Title>
        <Collapsible.Content>World</Collapsible.Content>
      </Collapsible.Container>,
    );
    // it should be open by default
    const content = screen.getByText('World');
    expect(content).toBeInTheDocument();
    const collapsible = screen.getByLabelText('collapsible');
    expect(collapsible).toHaveAttribute('data-state', 'open');

    const title = screen.getByText('Hello');
    await userEvent.click(title);

    expect(collapsible).toHaveAttribute('data-state', 'closed');
  });

  it('renders plain variant without border, rounded corners, or padding', async () => {
    render(
      <Collapsible.Container variant="plain" aria-label="plain-collapsible">
        <Collapsible.Title>Plain header</Collapsible.Title>
        <Collapsible.Content>Plain content</Collapsible.Content>
      </Collapsible.Container>,
    );

    const container = screen.getByLabelText('plain-collapsible');
    expect(container.className).not.toContain('border');
    expect(container.className).not.toContain('rounded-lg');

    const title = screen.getByText('Plain header');
    expect(title.className).toContain('p-0');
    expect(screen.getByText('Plain content')).toBeInTheDocument();

    await userEvent.click(title);
    expect(container).toHaveAttribute('data-state', 'closed');
    expect(screen.queryByText('Plain content')).not.toBeInTheDocument();
  });
});
