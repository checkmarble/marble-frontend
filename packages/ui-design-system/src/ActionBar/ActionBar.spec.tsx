import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { ActionBar, ActionButton } from './ActionBar';

const noop = () => undefined;

function slots(container: HTMLElement) {
  const bar = container.firstElementChild;
  if (!bar) throw new Error('missing action bar');
  return [...bar.children].filter((node) => node.classList.contains('peer'));
}

describe('ActionBar', () => {
  it('keeps a slot for an action that renders nothing', () => {
    function HiddenAction() {
      return null;
    }

    const { container } = render(
      <ActionBar>
        <HiddenAction />
        <ActionButton text="Enrich" onClick={noop} />
      </ActionBar>,
    );

    const [leading, enrich] = slots(container);
    expect(leading).toBeEmptyDOMElement();
    expect(enrich).not.toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: 'Enrich' })).toBeInTheDocument();
  });

  it('empties the slot when an action starts rendering nothing', async () => {
    function DisappearingAction() {
      const [visible, setVisible] = useState(true);
      if (!visible) return null;
      return <ActionButton text="Create SAR" onClick={() => setVisible(false)} />;
    }

    const { container } = render(
      <ActionBar>
        <DisappearingAction />
        <ActionButton text="Enrich" onClick={noop} />
      </ActionBar>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Create SAR' }));

    const [leading] = slots(container);
    expect(leading).toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: 'Enrich' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create SAR' })).not.toBeInTheDocument();
  });

  it('drops a child that was never rendered', () => {
    const { container } = render(
      <ActionBar>
        {false}
        <ActionButton text="Enrich" onClick={noop} />
      </ActionBar>,
    );

    expect(slots(container)).toHaveLength(1);
  });
});
