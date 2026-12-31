import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AgentCompanion, type AgentCompanionProps } from './AgentCompanion';

const BOX = new DOMRect(200, 200, 28, 28);

function renderCompanion(props: AgentCompanionProps = {}) {
  const { container, unmount } = render(<AgentCompanion size={BOX.width} {...props} />);
  const svg = container.querySelector('svg');
  if (!svg) throw new Error('The companion did not render');
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(BOX);
  const pupils = Array.from(svg.querySelectorAll<SVGElement>('[data-part="pupil"]'));
  return { svg, pupils, unmount };
}

function movePointer(clientX: number, clientY: number) {
  act(() => {
    window.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY }));
  });
}

describe('AgentCompanion', () => {
  it('renders as a decorative image of the given size', () => {
    const { svg } = renderCompanion({ size: 40 });

    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('width', '40');
    expect(svg).toHaveAttribute('height', '40');
  });

  it('looks at the pointer once it is within 100px, and away again when it leaves', () => {
    const { pupils } = renderCompanion();
    expect(pupils).toHaveLength(2);

    movePointer(500, 500);
    for (const pupil of pupils) expect(pupil.style.transform).toBe('');

    movePointer(BOX.right + 100, 214);
    for (const pupil of pupils) expect(pupil.style.transform).toMatch(/^translate\(/);

    movePointer(BOX.right + 101, 214);
    for (const pupil of pupils) expect(pupil.style.transform).toBe('');
  });

  it('honours a custom tracking distance', () => {
    const { pupils } = renderCompanion({ trackingDistance: 5 });

    movePointer(BOX.right + 6, 214);
    for (const pupil of pupils) expect(pupil.style.transform).toBe('');

    movePointer(BOX.right + 5, 214);
    for (const pupil of pupils) expect(pupil.style.transform).toMatch(/^translate\(/);
  });

  it('stops following the pointer once unmounted', () => {
    const { pupils, unmount } = renderCompanion();
    unmount();

    movePointer(214, 214);
    for (const pupil of pupils) expect(pupil.style.transform).toBe('');
  });
});
